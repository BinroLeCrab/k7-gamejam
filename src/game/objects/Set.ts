import * as THREE from 'three/webgpu';
import { luminance, mix, smoothstep, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import type { FolderApi } from 'tweakpane';
import Sprite, { SpriteOptions } from './Sprite';
import { K7, k7ScreenColors } from '../../constant/K7';
import { webgl } from '../../../main';

/**
 * Décor : toujours visible. Quand le calque K7 de sa couleur est actif (ou sauvegardé),
 * ses zones les plus lumineuses sont teintées de la couleur d'écran correspondante.
 */
export default class Set extends Sprite {
    /** UNIFORMS (initialisés avant init(), donc avant createMaterial()) */
    /** Couleur d'écran du calque du décor (blanc pour 'all'). */
    tintColor = uniform(new THREE.Color('#fff'));
    /** 0 : pas de teinte, 1 : teinte complète des zones lumineuses. */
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
        // pas de panneau de debug dans l'éditeur
        if (webgl.mode !== 'editor') this.setDebugObject();
    }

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
        const rgb = mix(tex.rgb, tinted, lum.mul(this.tintStrength));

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
        this.tintStrength.value = active ? 1 : 0;
    }

    setDebugObject() {
        this.debugFolder = webgl.debugger.addFolder({ title: `Décor ${this.id}`, expanded: false });
        this.debugFolder.addBinding(this.lumMin, 'value', { label: 'lumMin', min: 0, max: 1, step: 0.01 });
        this.debugFolder.addBinding(this.lumMax, 'value', { label: 'lumMax', min: 0, max: 1, step: 0.01 });
    }

    dispose() {
        this.debugFolder?.dispose();
        this.debugFolder = null;
        super.dispose();
    }
}
