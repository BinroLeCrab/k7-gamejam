import * as THREE from 'three/webgpu';
import gsap from 'gsap';
import { diffuseColor, mix, mrt, positionWorld, smoothstep, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import Sprite, { SpriteOptions } from './Sprite';
import Game from '../Game';
import { K7, type K7Color } from '../../constant/K7';
import { DEFAULT_SET_BLOOM_INTENSITY, type SetVariants } from '../levels/types';
import { webgl } from '../../../main';
import { createTileableNoiseTexture } from '../../utils/noiseTexture';

/** Nœud de texture TSL dont on change l'image (.value) sans recompiler le matériau. */
type TextureSlot = { value: THREE.Texture };

/**
 * Décor : toujours visible. Selon le calque K7 actif, il affiche une variante de couleur de son atlas
 * (table `setVariants` du niveau). Le passage d'une variante à l'autre part du centre bas de l'écran,
 * avec un bord irrégulier dessiné par un bruit de Perlin fractal ; le retour à la variante neutre se résorbe vers ce même point.
 */
export default class Set extends Sprite {
    /** Réglages communs à tous les décors. */
    static noise = {
        /** Fréquence du bruit par unité monde (plus grand : taches plus petites). */
        scale: uniform(0.35),
        /** Octaves de la texture de bruit (fixées à sa génération). */
        octaves: 4,
        /** Part du bruit dans la forme du front (0 : cercle parfait, 1 : taches sans direction). */
        amount: uniform(0.35),
        /** Durée de la propagation (s), un peu plus longue que celle des plateformes. */
        duration: 1.2,
        /** Point de départ de la propagation : centre bas de l'écran au moment du changement (monde). */
        origin: uniform(new THREE.Vector2()),
        /** Distance de l'origine au coin d'écran le plus éloigné : la propagation couvre tout l'écran. */
        radius: uniform(1),
    };

    /** Place l'origine de la propagation au centre bas de l'écran actuel. */
    private static updateOrigin() {
        const camera = webgl.scene?.cameraManager?.camera;
        if (!camera) return;
        const halfW = (camera.right - camera.left) / (2 * camera.zoom);
        const halfH = (camera.top - camera.bottom) / (2 * camera.zoom);
        Set.noise.origin.value.set(camera.position.x, camera.position.y - halfH);
        Set.noise.radius.value = Math.hypot(halfW, 2 * halfH);
    }
    private static noiseDebugReady = false;

    /** Cellules du réseau de bruit sur la largeur de la texture : à `scale` près, même motif que l'ancien bruit calculé. */
    private static readonly NOISE_PERIOD = 4;
    private static noiseTexture: THREE.Texture | null = null;
    /** Texture de bruit partagée par tous les décors, générée au premier besoin. */
    private static getNoiseTexture() {
        Set.noiseTexture ??= createTileableNoiseTexture(256, Set.NOISE_PERIOD, Set.noise.octaves);
        return Set.noiseTexture;
    }

    /** Passage de la texture de départ (0) à celle d'arrivée (1), animé par gsap. */
    progress = uniform(1);
    private variants: SetVariants | undefined;
    /** Variante demandée (undefined : texture de base de l'atlas). */
    private variant: string | undefined;
    private fromNode!: TextureSlot;
    private toNode!: TextureSlot;
    /** Hors transition : une seule lecture de texture (la variante affichée), sans bruit. */
    private staticNode!: TextureSlot;
    private staticMaterial: THREE.MeshBasicNodeMaterial | null = null;
    /** Pendant une transition : deux variantes mélangées selon le front bruité. */
    private transitionMaterial: THREE.MeshBasicNodeMaterial | null = null;

    constructor(o: SpriteOptions, variants?: SetVariants) {
        super({ ...o, bloomIntensity: o.bloomIntensity ?? DEFAULT_SET_BLOOM_INTENSITY });
        this.variants = variants;
    }

    protected get followsLayers() {
        return !this.alwaysVisible && !!this.variants;
    }

    init(): void {
        this.variant = this.variantFor(null);
        super.init();
        // état initial sans animation (super.init() a pu lancer une transition vers le calque courant)
        this.showVariant(this.variant, false);
        this.warmUpTransition();
        if (webgl.mode !== 'editor') this.setDebugObject();
    }

    /** Change la table de variantes (éditeur) et affiche aussitôt celle du calque `layer`. */
    setVariants(variants: SetVariants | undefined, layer: K7Color = 'all') {
        this.variants = variants;
        this.previewLayer(layer, false);
    }

    /** Affiche la variante d'un calque, sans passer par le LayerManager (éditeur). */
    previewLayer(layer: K7Color, animate = true) {
        const index = layer === 'all' ? -1 : K7.indexOf(layer);
        this.showVariant(this.variantFor(index >= 0 ? index : null), animate);
    }

    private variantFor(layer: number | null) {
        if (!this.variants) return undefined;
        const color = layer != null ? K7[layer] : undefined;
        return (color && this.variants[color]) || this.variants.neutral;
    }

    private textureFor(variant: string | undefined) {
        return Game.instance?.atlasManager.getVariantTexture(this.atlasName, variant) ?? this.texture;
    }

    /**
     * Crée les deux matériaux du décor et renvoie celui à afficher maintenant.
     * Le matériau de transition (deux textures + bruit) ne sert que pendant les ~1 s d'une transition :
     * le reste du temps, le matériau statique coûte une seule lecture de texture par pixel.
     */
    createMaterial(): THREE.MeshBasicNodeMaterial {
        const { x, y, w, h } = this.frameSize;
        const { w: aw, h: ah } = this.atlasSize;
        const u0 = x / aw;
        const v0 = 1 - (y + h) / ah; // bord bas de la région (origine en bas à gauche)

        // les variantes ont la même disposition que l'atlas de base : mêmes UV
        const atlasUV = uv()
            .mul(vec2(w / aw, h / ah))
            .add(vec2(u0, v0));

        const current = this.textureFor(this.variant);
        const fromTex = texture(current, atlasUV);
        const toTex = texture(current, atlasUV);
        // three.js fusionne les nœuds de texture qui partent de la même image (clé = uuid de la texture) :
        // sans clé propre, changer toTex.value n'aurait aucun effet
        fromTex.getUniformHash = () => fromTex.uuid;
        toTex.getUniformHash = () => toTex.uuid;
        this.fromNode = fromTex;
        this.toNode = toTex;

        // Bruit en coordonnées monde : les décors superposés partagent le même motif
        const { scale, amount, origin, radius } = Set.noise;
        const noiseUV = positionWorld.xy.mul(scale).div(Set.NOISE_PERIOD);
        const noise = texture(Set.getNoiseTexture(), noiseUV).r;
        // 0 à l'origine (centre bas de l'écran), 1 au coin le plus éloigné, front déformé par le bruit
        const distance = positionWorld.xy.sub(origin).length().div(radius).clamp(0, 1);
        const front = mix(distance, noise, amount);
        // progression 0 → 1 : le seuil monte de -softness à 1, la texture d'arrivée s'étend depuis l'origine
        const { softness } = Sprite.transition;
        const threshold = this.progress.mul(softness.add(1)).sub(softness);
        const mask = smoothstep(threshold, threshold.add(softness), front).oneMinus();

        const staticTex = texture(current, atlasUV);
        this.staticNode = staticTex;

        this.staticMaterial?.dispose();
        this.transitionMaterial?.dispose();
        this.transitionMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true });
        this.transitionMaterial.colorNode = mix(fromTex, toTex, mask);
        this.staticMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true });
        this.staticMaterial.colorNode = staticTex;
        // bloom du décor, comme les autres sprites (voir Sprite.createMaterial)
        [this.staticMaterial, this.transitionMaterial].forEach((m) => {
            m.mrtNode = mrt({ bloomIntensity: vec4(this.bloomIntensity, 0, 0, diffuseColor.a) });
        });

        return this.isTransitioning ? this.transitionMaterial : this.staticMaterial;
    }

    private get isTransitioning() {
        return gsap.isTweening(this.progress);
    }

    /** Pendant une transition : matériau bruité. Sinon : matériau statique sur la texture affichée. */
    private useTransitionMaterial(on: boolean) {
        if (!this.mesh || !this.staticMaterial || !this.transitionMaterial) return;
        if (!on) this.staticNode.value = this.progress.value >= 0.5 ? this.toNode.value : this.fromNode.value;
        this.mesh.material = on ? this.transitionMaterial : this.staticMaterial;
    }

    /**
     * Affiche le matériau de transition pendant les deux premières frames :
     * son shader est compilé au chargement du niveau plutôt qu'au premier changement de calque (saccade).
     */
    private warmUpTransition() {
        this.useTransitionMaterial(true);
        requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                if (!this.isTransitioning) this.useTransitionMaterial(false);
            }),
        );
    }

    /** Le décor reste visible : seule sa variante dépend des calques (le calque courant prime sur le sauvegardé). */
    toggleVisibility(currentLayer: number | null, savedLayer: number | null): void {
        this.showVariant(this.variantFor(currentLayer ?? savedLayer));
    }

    private showVariant(variant: string | undefined, animate = true) {
        if (!this.fromNode) return;
        const target = this.textureFor(variant);
        const changed = variant !== this.variant;
        this.variant = variant;

        if (!animate) {
            gsap.killTweensOf(this.progress);
            this.fromNode.value = target;
            this.toNode.value = target;
            this.progress.value = 1;
            this.useTransitionMaterial(false);
            return;
        }
        // même variante : une transition déjà lancée vers elle continue
        if (!changed) return;
        gsap.killTweensOf(this.progress);

        // texture qui occupe la majeure partie du décor (une transition peut être en cours)
        const showingTo = this.progress.value >= 0.5;
        const current = showingTo ? this.toNode.value : this.fromNode.value;
        const tween = {
            duration: Set.noise.duration,
            ease: 'sine.inOut',
            onComplete: () => this.useTransitionMaterial(false),
        };
        this.useTransitionMaterial(true);

        if (target === current) {
            // retour vers la texture déjà dominante : on termine la transition dans son sens
            gsap.to(this.progress, { ...tween, value: showingTo ? 1 : 0 });
            return;
        }

        Set.updateOrigin();
        const neutral = this.textureFor(this.variants?.neutral);
        if (target === neutral) {
            // retour au neutre : la variante colorée se résorbe vers l'origine
            this.fromNode.value = target;
            this.toNode.value = current;
            this.progress.value = 1;
            gsap.to(this.progress, { ...tween, value: 0 });
        } else {
            // la nouvelle variante s'étend depuis l'origine
            this.fromNode.value = current;
            this.toNode.value = target;
            this.progress.value = 0;
            gsap.to(this.progress, { ...tween, value: 1 });
        }
    }

    setDebugObject() {
        if (Set.noiseDebugReady) return;
        Set.noiseDebugReady = true;
        const folder = webgl.debugger.addFolder({ title: 'Transition des décors', expanded: false });
        folder.addBinding(Set.noise, 'duration', { min: 0.1, max: 4, step: 0.05 });
        folder.addBinding(Set.noise.scale, 'value', { label: 'noise scale', min: 0.05, max: 3, step: 0.05 });
        folder.addBinding(Set.noise.amount, 'value', { label: 'noise amount', min: 0, max: 1, step: 0.01 });
    }

    dispose() {
        gsap.killTweensOf(this.progress);
        this.staticMaterial?.dispose();
        this.transitionMaterial?.dispose();
        this.staticMaterial = this.transitionMaterial = null;
        super.dispose();
    }
}
