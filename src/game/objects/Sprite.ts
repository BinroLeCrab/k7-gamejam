import * as THREE from 'three/webgpu';
import Game from '../Game';
import { texture, uv, vec2 } from 'three/tsl';
import { webgl } from '../../../main';
import { K7 } from '../../constant/K7';
import type { K7Color } from '../../constant/K7';
import { AABB, DEFAULT_SCALE, Vec2 } from '../levels/types';

export interface SpriteOptions {
    id: string;
    /** Nom de la frame (texture) dans l'atlas. */
    spriteName: string;
    atlasName: string;
    position: Vec2;
    color?: K7Color;
    scale?: number;
    /** Ignore les calques K7 : le sprite reste toujours visible (utilisé par l'éditeur). */
    alwaysVisible?: boolean;
}

export default class Sprite {
    declare atlasSize: { w: number; h: number };
    declare frameSize: { x: number; y: number; w: number; h: number };
    declare texture: THREE.Texture;
    declare mesh: THREE.Mesh;
    declare private transform: AABB;

    id: string;
    spriteName: string;
    atlasName: string;
    color: K7Color;
    scale: number;
    visible: boolean = true;
    alwaysVisible: boolean;
    inXY: THREE.Vector2Like;
    private listensToLayers = false;

    constructor(options: SpriteOptions) {
        this.id = options.id;
        this.atlasName = options.atlasName;
        this.spriteName = options.spriteName;
        this.color = options.color ?? 'all';
        this.scale = options.scale ?? DEFAULT_SCALE;
        this.transform = { x: 0, y: 0, w: 0, h: 0 };
        this.alwaysVisible = options.alwaysVisible ?? false;
        this.inXY = { ...options.position };
    }

    /** Crée le mesh et l'ajoute à la scène : à appeler après le constructeur (les sous-classes ont alors leurs champs initialisés). */
    init() {
        this.createSprite();
        this.setPosition(this.inXY.x, this.inXY.y);

        if (this.color === 'all' || this.alwaysVisible) {
            return;
        }

        const layerManager = Game.instance?.layerManager;
        if (!layerManager) return;
        layerManager.on('layer-changed', this.onLayerChanged);
        this.listensToLayers = true;
        this.toggleVisibility(layerManager.currentLayer ?? null, layerManager.savedLayer ?? null);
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
            this.mesh.visible = true;
            this.visible = true;
        } else {
            this.mesh.visible = false;
            this.visible = false;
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

        const material = new THREE.MeshBasicNodeMaterial();
        material.colorNode = texture(this.texture, atlasUV);
        material.transparent = true;
        return material;
    }

    updateTransform() {
        this.transform.x = this.mesh.position.x;
        this.transform.y = this.mesh.position.y;
    }

    getTransform() {
        return this.transform;
    }

    /** Retire le sprite de la scène et libère ses ressources GPU et ses abonnements. */
    dispose() {
        if (this.listensToLayers) {
            Game.instance?.layerManager?.off('layer-changed', this.onLayerChanged);
            this.listensToLayers = false;
        }
        webgl.scene.remove(this.mesh);
        this.mesh.geometry.dispose();
        (this.mesh.material as THREE.Material).dispose();
    }
update() {
    }
}
