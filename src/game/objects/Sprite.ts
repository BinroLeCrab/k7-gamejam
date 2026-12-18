import * as THREE from 'three/webgpu';
import Game from '../Game';
import gsap from 'gsap';
import { diffuseColor, mrt, smoothstep, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import { webgl } from '../../../main';
import { K7 } from '../../constant/K7';
import type { K7Color } from '../../constant/K7';
import { AABB, DEFAULT_BLOOM_INTENSITY, DEFAULT_SCALE, Hitbox, Vec2 } from '../levels/types';

export interface SpriteOptions {
    id: string;
    /** Nom de la frame (texture) dans l'atlas. */
    spriteName: string;
    atlasName: string;
    position: Vec2;
    color?: K7Color;
    scale?: number;
    zIndex?: number;
    /** Ignore les calques K7 : le sprite reste toujours visible (utilisé par l'éditeur). */
    alwaysVisible?: boolean;
    /** Part du sprite envoyée au bloom (0 : aucun bloom). 1 par défaut. */
    bloomIntensity?: number;
    /** Zone de collision relative au sprite (voir SpriteDesc.hitbox). Absent : tout le sprite. */
    hitbox?: Hitbox;
}

export default class Sprite {
    declare atlasSize: { w: number; h: number };
    declare frameSize: { x: number; y: number; w: number; h: number };
    declare texture: THREE.Texture;
    declare mesh: THREE.Mesh;
    declare private transform: AABB;
    /** Pinceau qui découpe l'apparition / la disparition (null : pas de transition). */
    transitionTexture: THREE.Texture | null = null;

    id: string;
    declare spriteName: string;
    atlasName: string;
    color: K7Color;
    scale: number;
    zIndex: number;
    visible: boolean = true;
    alwaysVisible: boolean;
    inXY: THREE.Vector2Like;
    /** Part du sprite envoyée au bloom, écrite dans la sortie MRT « bloomIntensity » (voir PostProcessing). */
    bloomIntensity = uniform(DEFAULT_BLOOM_INTENSITY);
    private listensToLayers = false;
    /** Zone de collision relative au sprite ; undefined : tout le sprite. */
    hitbox: Hitbox | undefined;
    private hitboxBounds: AABB = { x: 0, y: 0, w: 0, h: 0 };

    /** Réglages de transition communs à tous les sprites (modifiables dans le panneau de debug). */
    static transition = {
        duration: 0.6,
        /** Largeur du bord adouci de la découpe (0 : bord net). */
        softness: uniform(0.15),
        /** Taille du pinceau par rapport au plus grand côté du sprite (≥ 1.42 : les coins sont couverts par le tourbillon). */
        brushScale: uniform(1.5),
    };
    private static transitionDebugReady = false;

    /** UNIFORMS : 0 = caché, 1 = affiché. */
    transitionProgress = uniform(1);

    constructor(options: SpriteOptions) {
        this.id = options.id;
        this.atlasName = options.atlasName;

        if (this.atlasName === 'tuto') {
            // retire le suffixe "_axis"
            if (!Game.instance?.isAxisMachine()) {
                this.spriteName = options.spriteName.replace('_axis', '_desktop');
            }
        } else {
            this.spriteName = options.spriteName;
        }

        this.color = options.color ?? 'all';
        this.scale = options.scale ?? DEFAULT_SCALE;
        this.zIndex = options.zIndex ?? 0;
        this.transform = { x: 0, y: 0, w: 0, h: 0 };
        this.alwaysVisible = options.alwaysVisible ?? false;
        this.inXY = { ...options.position };
        if (options.bloomIntensity !== undefined) this.bloomIntensity.value = options.bloomIntensity;
        this.hitbox = options.hitbox ? { ...options.hitbox } : undefined;
    }

    /** Crée le mesh et l'ajoute à la scène : à appeler après le constructeur (les sous-classes ont alors leurs champs initialisés). */
    /** Le sprite réagit aux changements de calque K7 (surchargé par les décors). */
    protected get followsLayers() {
        return this.color !== 'all' && !this.alwaysVisible;
    }

    init() {
        const hasLayer = this.followsLayers;
        // avant createSprite() : createMaterial() en a besoin
        if (hasLayer) this.transitionTexture = Sprite.getTransitionTexture();

        this.createSprite();
        this.setPosition(this.inXY.x, this.inXY.y);

        if (!hasLayer) return;

        const layerManager = Game.instance?.layerManager;
        if (!layerManager) return;
        layerManager.on('layer-changed', this.onLayerChanged);
        this.listensToLayers = true;
        // état initial sans animation
        this.toggleVisibility(layerManager.currentLayer ?? null, layerManager.savedLayer ?? null);
        gsap.killTweensOf(this.transitionProgress);
        this.transitionProgress.value = this.visible ? 1 : 0;
        this.mesh.visible = this.visible;
    }

    private static getTransitionTexture() {
        const tex = Game.instance!.atlasManager.loadTexture('textures/transi_brush.png');
        if (!Sprite.transitionDebugReady && webgl.mode !== 'editor') {
            Sprite.transitionDebugReady = true;
            const folder = webgl.debugger.addFolder({ title: 'Transition des calques', expanded: false });
            folder.addBinding(Sprite.transition, 'duration', { min: 0, max: 2, step: 0.05 });
            folder.addBinding(Sprite.transition.softness, 'value', { label: 'softness', min: 0.01, max: 0.5, step: 0.01 });
            folder.addBinding(Sprite.transition.brushScale, 'value', { label: 'brushScale', min: 0.5, max: 4, step: 0.05 });
        }
        return tex;
    }

    setPosition(x: number, y: number) {
        this.mesh.position.set(x, y, this.mesh.position.z);
        this.transform.x = x;
        this.transform.y = y;
    }

    setScale(scale: number) {
        this.scale = scale;
        this.mesh.scale.set(scale, scale, 1);
        this.updateTransformSize();
    }

    /** Change la frame affichée (et donc la taille du sprite). */
    setFrame(atlasName: string, spriteName: string) {
        this.atlasName = atlasName;
        this.spriteName = spriteName;
        this.initSizes();
        this.mesh.geometry.dispose();
        (this.mesh.material as THREE.Material).dispose();
        this.mesh.geometry = this.createGeometry();
        this.mesh.material = this.createMaterial();
    }

    /** Handler stable (pour pouvoir se désabonner) qui délègue à toggleVisibility, surchargeable. */
    onLayerChanged = (currentLayer: number | null, savedLayer: number | null) => {
        this.toggleVisibility(currentLayer, savedLayer);
    };

    toggleVisibility(currentLayer: number | null, savedLayer: number | null) {
        if (
            (currentLayer != null && K7[currentLayer] === this.color) ||
            (savedLayer != null && K7[savedLayer] === this.color)
        ) {
            this.triggerDisplayAnim(true);
        } else {
            this.triggerDisplayAnim(false);
        }
    }

    initSizes() {
        const atlasManager = Game.instance!.atlasManager;
        const frame = atlasManager.getObjectFromAtlas(this.atlasName, this.spriteName);
        if (!frame) {
            throw new Error(`Frame « ${this.spriteName} » introuvable dans l'atlas « ${this.atlasName} »`);
        }
        this.atlasSize = atlasManager.getMetaDataFromAtlas(this.atlasName).size;
        this.frameSize = frame.frame;
        this.texture = atlasManager.items[this.atlasName].texture;
        this.updateTransformSize();
    }

    private updateTransformSize() {
        const ppu = Game.instance!.ppu;
        this.transform.w = (this.frameSize.w / ppu) * this.scale;
        this.transform.h = (this.frameSize.h / ppu) * this.scale;
    }

    createSprite() {
        this.initSizes();
        this.mesh = new THREE.Mesh(this.createGeometry(), this.createMaterial());
        this.mesh.scale.set(this.scale, this.scale, 1);
        this.mesh.position.z = this.zIndex;
        this.mesh.userData.sprite = this;
        webgl.scene.add(this.mesh);
    }

    createGeometry() {
        return new THREE.PlaneGeometry(this.frameSize.w / Game.instance!.ppu, this.frameSize.h / Game.instance!.ppu);
    }

    createMaterial() {
        const { x, y, w, h } = this.frameSize;
        const { w: aw, h: ah } = this.atlasSize;
        const u0 = x / aw;
        const v0 = 1 - (y + h) / ah; // bord bas de la région (origine en bas à gauche)

        const offset = vec2(u0, v0);
        const scale = vec2(w / aw, h / ah);

        const atlasUV = uv().mul(scale).add(offset);
        const color = texture(this.texture, atlasUV);

        const material = new THREE.MeshBasicNodeMaterial();
        material.transparent = true;
        // alpha = celui du pixel : les zones transparentes du sprite ne touchent pas au masque de bloom
        material.mrtNode = mrt({
            bloomIntensity: vec4(this.bloomIntensity, 0, 0, diffuseColor.a),
        });

        if (!this.transitionTexture) {
            material.colorNode = color;
            return material;
        }

        // Pinceau (tourbillon) carré, centré sur le sprite et dimensionné sur son plus grand côté :
        // il n'est pas déformé sur les formes allongées et couvre tout le sprite
        const { softness, brushScale } = Sprite.transition;
        const aspect = vec2(w / Math.max(w, h), h / Math.max(w, h));
        const brushUV = uv().sub(0.5).mul(aspect).div(brushScale).add(0.5);
        const brush = texture(this.transitionTexture, brushUV).r;

        // progress 0 → 1 : le seuil descend de 1 à -softness, les zones claires du pinceau (le centre) apparaissent en premier
        const threshold = this.transitionProgress.mul(softness.add(1)).oneMinus();
        const reveal = smoothstep(threshold, threshold.add(softness), brush);

        material.colorNode = color;
        material.opacityNode = color.a.mul(reveal);
        return material;
    }

    updateTransform() {
        this.transform.x = this.mesh.position.x;
        this.transform.y = this.mesh.position.y;
    }

    getTransform() {
        return this.transform;
    }

    /** Zone de collision en unités monde (le sprite entier sans hitbox réglée). */
    getHitbox(): AABB {
        const t = this.transform;
        const hb = this.hitbox;
        if (!hb) return t;
        const box = this.hitboxBounds;
        box.x = t.x + hb.x * t.w;
        box.y = t.y + hb.y * t.h;
        box.w = hb.w * t.w;
        box.h = hb.h * t.h;
        return box;
    }

    /** Décalage du centre de la hitbox par rapport au centre du sprite, en unités monde. */
    getHitboxOffset() {
        const hb = this.hitbox;
        const t = this.transform;
        return hb ? { x: hb.x * t.w, y: hb.y * t.h } : { x: 0, y: 0 };
    }

    /**
     * Affiche ou masque le sprite. La collision (visible) change tout de suite ; le mesh disparaît à la fin de l'animation.
     */
    triggerDisplayAnim(show: boolean) {
        this.visible = show;
        if (!this.transitionTexture) {
            this.mesh.visible = show;
            return;
        }

        gsap.killTweensOf(this.transitionProgress);
        if (show) this.mesh.visible = true;
        gsap.to(this.transitionProgress, {
            value: show ? 1 : 0,
            duration: Sprite.transition.duration,
            ease: show ? 'power2.out' : 'power2.in',
            onComplete: () => {
                if (!show) this.mesh.visible = false;
            },
        });
    }

    dispose() {
        gsap.killTweensOf(this.transitionProgress);
        if (this.listensToLayers) {
            Game.instance?.layerManager?.off('layer-changed', this.onLayerChanged);
            this.listensToLayers = false;
        }
        webgl.scene.remove(this.mesh);
        this.mesh.geometry.dispose();
        (this.mesh.material as THREE.Material).dispose();
    }

    update() { }
}
