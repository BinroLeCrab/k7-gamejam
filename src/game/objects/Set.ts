import * as THREE from 'three/webgpu';
import gsap from 'gsap';
import { luminance, mix, mx_fractal_noise_float, positionWorld, smoothstep, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import type { FolderApi } from 'tweakpane';
import Sprite, { SpriteOptions } from './Sprite';
import { K7, k7ScreenColors } from '../../constant/K7';
import { webgl } from '../../../main';

/**
 * Décor : toujours visible. Quand le calque K7 de sa couleur est actif (ou sauvegardé),
 * ses zones les plus lumineuses sont teintées de la couleur d'écran correspondante.
 * La teinte se propage depuis le centre bas de l'écran (et s'y résorbe), avec un bord irrégulier dessiné par un bruit de Perlin fractal.
 */
export default class Set extends Sprite {
    /** Réglages communs à tous les décors. */
    static noise = {
        /** Fréquence du bruit par unité monde (plus grand : taches plus petites). */
        scale: uniform(0.35),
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

    /** UNIFORMS (initialisés avant init(), donc avant createMaterial()) */
    /** Couleur d'écran du calque du décor (blanc pour 'all'). */
    tintColor = uniform(new THREE.Color('#fff'));
    /** Progression de la teinte : 0 = aucune, 1 = teinte complète des zones lumineuses (animée par gsap). */
    tintStrength = uniform(0);
    lumMin = uniform(0);
    lumMax = uniform(0.2);

    private debugFolder: FolderApi | null = null;

    constructor(o: SpriteOptions) {
        super(o);
        this.setColor(this.color);
    }

    init(): void {
        super.init();
        // état initial sans animation
        gsap.killTweensOf(this.tintStrength);
        this.tintStrength.value = this.tintActive ? 1 : 0;
        // pas de panneau de debug dans l'éditeur
        if (webgl.mode !== 'editor') this.setDebugObject();
    }

    private tintActive = false;

    /** Change la couleur K7 du décor (et donc la couleur de la teinte). */
    setColor(color: SpriteOptions['color']) {
        this.color = color ?? 'all';
        const screen = k7ScreenColors.find((c) => c.type === this.color)?.color ?? '#fff';
        this.tintColor.value.set(screen);
    }

    createMaterial(): THREE.MeshBasicNodeMaterial {
        const { x, y, w, h } = this.frameSize;
        const { w: aw, h: ah } = this.atlasSize;
        const u0 = x / aw;
        const v0 = 1 - (y + h) / ah; // bord bas de la région (origine en bas à gauche)

        const atlasUV = uv()
            .mul(vec2(w / aw, h / ah))
            .add(vec2(u0, v0));

        const tex = texture(this.texture, atlasUV);
        // 0 dans les zones sombres, 1 dans les plus lumineuses
        const lum = smoothstep(this.lumMin, this.lumMax, luminance(tex.rgb));
        // filtre multiplicatif, appliqué seulement sur les zones lumineuses et quand le calque est actif
        const tinted = tex.rgb.mul(this.tintColor);
        // Bruit en coordonnées monde : les décors superposés partagent le même motif
        const { scale, octaves, amount, origin, radius } = Set.noise;
        const noise = mx_fractal_noise_float(positionWorld.xy.mul(scale), octaves).mul(0.5).add(0.5).clamp(0, 1);
        // 0 à l'origine (centre bas de l'écran), 1 au coin le plus éloigné, front déformé par le bruit
        const distance = positionWorld.xy.sub(origin).length().div(radius).clamp(0, 1);
        const front = mix(distance, noise, amount);
        // progression 0 → 1 : le seuil monte de -softness à 1, la teinte s'étend depuis l'origine
        const { softness } = Sprite.transition;
        const threshold = this.tintStrength.mul(softness.add(1)).sub(softness);
        const mask = smoothstep(threshold, threshold.add(softness), front).oneMinus();
        const rgb = mix(tex.rgb, tinted, lum.mul(mask));

        const material = new THREE.MeshBasicNodeMaterial();
        material.colorNode = vec4(rgb, tex.a);
        material.transparent = true;
        return material;
    }

    /** Le décor reste visible : seule la teinte dépend des calques. */
    toggleVisibility(currentLayer: number | null, savedLayer: number | null): void {
        const active =
            this.color !== 'all' &&
            ((currentLayer != null && K7[currentLayer] === this.color) ||
                (savedLayer != null && K7[savedLayer] === this.color));
        if (active === this.tintActive) return;
        this.tintActive = active;
        Set.updateOrigin();
        gsap.killTweensOf(this.tintStrength);
        gsap.to(this.tintStrength, {
            value: active ? 1 : 0,
            duration: Set.noise.duration,
            ease: 'sine.inOut',
        });
    }

    setDebugObject() {
        this.debugFolder = webgl.debugger.addFolder({ title: `Décor ${this.id}`, expanded: false });
        this.debugFolder.addBinding(this.lumMin, 'value', { label: 'lumMin', min: 0, max: 1, step: 0.01 });
        this.debugFolder.addBinding(this.lumMax, 'value', { label: 'lumMax', min: 0, max: 1, step: 0.01 });
        if (!Set.noiseDebugReady) {
            Set.noiseDebugReady = true;
            const folder = webgl.debugger.addFolder({ title: 'Transition des décors', expanded: false });
            folder.addBinding(Set.noise, 'duration', { min: 0.1, max: 4, step: 0.05 });
            folder.addBinding(Set.noise.scale, 'value', { label: 'noise scale', min: 0.05, max: 3, step: 0.05 });
            folder.addBinding(Set.noise.amount, 'value', { label: 'noise amount', min: 0, max: 1, step: 0.01 });
        }
    }

    dispose() {
        gsap.killTweensOf(this.tintStrength);
        this.debugFolder?.dispose();
        this.debugFolder = null;
        super.dispose();
    }
}
