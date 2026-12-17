import * as THREE from 'three/webgpu';
import gsap from 'gsap';
import { diffuseColor, mix, mrt, positionWorld, smoothstep, step, texture, uniform, uv, vec4 } from 'three/tsl';
import Sprite, { SpriteOptions } from './Sprite';
import Game from '../Game';
import { K7, type K7Color } from '../../constant/K7';
import { DEFAULT_SET_BLOOM_INTENSITY, type SetVariants } from '../levels/types';
import { webgl } from '../../../main';
import { createTileableNoiseTexture } from '../../utils/noiseTexture';

/**
 * Image d'une variante et position de la frame du décor dans cette image.
 * `transform` : UV du quad → UV de l'atlas (xy = échelle, zw = décalage).
 * `bounds` : région de la frame dans l'atlas (umin, vmin, umax, vmax) ; transparent en dehors.
 */
interface VariantSource {
    texture: THREE.Texture;
    transform: THREE.Vector4;
    bounds: THREE.Vector4;
}

/** Lecture d'une variante dans le shader : image et calage modifiables sans recompiler le matériau. */
interface TextureSlot {
    node: { value: THREE.Texture };
    transform: { value: THREE.Vector4 };
    bounds: { value: THREE.Vector4 };
    color: ReturnType<typeof vec4>;
    source: VariantSource | null;
}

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
    private from!: TextureSlot;
    private to!: TextureSlot;
    /** Hors transition : une seule lecture de texture (la variante affichée), sans bruit. */
    private still!: TextureSlot;
    /** Sources déjà calculées, par variante (la clé '' : l'image de base). */
    private sources = new Map<string, VariantSource>();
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

    /**
     * Image et calage de la variante. Chaque variante a son propre découpage : la frame est retrouvée par son nom,
     * et sa région est replacée sur le quad du décor (dimensionné d'après l'atlas de base) grâce aux infos de rognage.
     * Variante non chargée ou sans frame de ce nom : image de base.
     */
    private sourceFor(variant: string | undefined): VariantSource {
        const manager = Game.instance!.atlasManager;
        const texture = manager.getVariantTexture(this.atlasName, variant);
        const found = texture ? manager.getVariantFrame(this.atlasName, variant, this.spriteName) : undefined;
        const key = found ? variant! : '';
        let source = this.sources.get(key);
        if (source) return source;

        const base = manager.getObjectFromAtlas(this.atlasName, this.spriteName)!;
        const frame = found?.frame ?? base;
        const { w: aw, h: ah } = found?.atlasSize ?? this.atlasSize;
        if (frame.rotated) console.warn(`Frame tournée non gérée : « ${this.spriteName} » (${this.atlasName}/${variant}).`);
        // rectangle du quad dans l'image d'origine (avant rognage), ramené à la taille d'origine de la variante
        const kx = frame.sourceSize.w / base.sourceSize.w;
        const ky = frame.sourceSize.h / base.sourceSize.h;
        const bx = base.spriteSourceSize.x * kx;
        const by = base.spriteSourceSize.y * ky;
        const bw = base.spriteSourceSize.w * kx;
        const bh = base.spriteSourceSize.h * ky;
        const { x: fx, y: fy, w: fw, h: fh } = frame.frame;
        const { x: vx, y: vy } = frame.spriteSourceSize;
        // pixel de l'atlas = position de la frame + (point d'origine - coin rogné) ; v vers le haut
        source = {
            texture: texture && found ? texture : this.texture,
            transform: new THREE.Vector4(bw / aw, bh / ah, (fx - vx + bx) / aw, 1 - (fy - vy + by + bh) / ah),
            bounds: new THREE.Vector4(fx / aw, 1 - (fy + fh) / ah, (fx + fw) / aw, 1 - fy / ah),
        };
        this.sources.set(key, source);
        return source;
    }

    /** Lecture de texture calée par uniforms : changer de variante ne recompile rien. */
    private createSlot(initial: VariantSource): TextureSlot {
        const transform = uniform(initial.transform.clone());
        const bounds = uniform(initial.bounds.clone());
        const atlasUV = uv().mul(transform.xy).add(transform.zw);
        const node = texture(initial.texture, atlasUV);
        // three.js fusionne les nœuds de texture qui partent de la même image (clé = uuid de la texture) :
        // sans clé propre, changer node.value n'aurait aucun effet
        node.getUniformHash = () => node.uuid;
        const inside = step(bounds.x, atlasUV.x)
            .mul(step(atlasUV.x, bounds.z))
            .mul(step(bounds.y, atlasUV.y))
            .mul(step(atlasUV.y, bounds.w));
        const slot: TextureSlot = { node, transform, bounds, color: vec4(node.rgb, node.a.mul(inside)), source: null };
        this.assign(slot, initial);
        return slot;
    }

    private assign(slot: TextureSlot, source: VariantSource) {
        slot.source = source;
        slot.node.value = source.texture;
        slot.transform.value.copy(source.transform);
        slot.bounds.value.copy(source.bounds);
    }

    /**
     * Crée les deux matériaux du décor et renvoie celui à afficher maintenant.
     * Le matériau de transition (deux textures + bruit) ne sert que pendant les ~1 s d'une transition :
     * le reste du temps, le matériau statique coûte une seule lecture de texture par pixel.
     */
    createMaterial(): THREE.MeshBasicNodeMaterial {
        // frame ou atlas changé (setFrame) : calages à recalculer
        this.sources.clear();
        const current = this.sourceFor(this.variant);
        this.from = this.createSlot(current);
        this.to = this.createSlot(current);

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

        this.still = this.createSlot(current);

        this.staticMaterial?.dispose();
        this.transitionMaterial?.dispose();
        this.transitionMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true });
        this.transitionMaterial.colorNode = mix(this.from.color, this.to.color, mask);
        this.staticMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true });
        this.staticMaterial.colorNode = this.still.color;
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
        if (!on) this.assign(this.still, (this.progress.value >= 0.5 ? this.to : this.from).source!);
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
        if (!this.from) return;
        const target = this.sourceFor(variant);
        const changed = variant !== this.variant;
        this.variant = variant;

        if (!animate) {
            gsap.killTweensOf(this.progress);
            this.assign(this.from, target);
            this.assign(this.to, target);
            this.progress.value = 1;
            this.useTransitionMaterial(false);
            return;
        }
        // même variante : une transition déjà lancée vers elle continue
        if (!changed) return;
        gsap.killTweensOf(this.progress);

        // texture qui occupe la majeure partie du décor (une transition peut être en cours)
        const showingTo = this.progress.value >= 0.5;
        const current = (showingTo ? this.to : this.from).source!;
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
        const neutral = this.sourceFor(this.variants?.neutral);
        if (target === neutral) {
            // retour au neutre : la variante colorée se résorbe vers l'origine
            this.assign(this.from, target);
            this.assign(this.to, current);
            this.progress.value = 1;
            gsap.to(this.progress, { ...tween, value: 0 });
        } else {
            // la nouvelle variante s'étend depuis l'origine
            this.assign(this.from, current);
            this.assign(this.to, target);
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
