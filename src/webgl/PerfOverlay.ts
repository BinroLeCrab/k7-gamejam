import type { WebGPURenderer } from 'three/webgpu';

/** Une mesure du temps GPU toutes les N frames (attendre chaque frame ralentirait le rendu). */
const GPU_SAMPLE_EVERY = 6;
/** Rafraîchissement de l'affichage, en ms. */
const REFRESH_MS = 500;

/**
 * Compteur de performances : FPS, temps de frame, temps GPU, résolution, draw calls et mémoire des textures.
 * Affiché dans le jeu en dev (masquable avec ?perf=0) ; en production ou dans l'éditeur, avec ?perf.
 *
 * Temps GPU : timestamp queries de WebGPU quand le GPU les permet (renderer créé avec trackTimestamp),
 * sinon durée du rendu jusqu'à la fin du travail soumis (onSubmittedWorkDone), qui le surestime un peu.
 * Dans les deux cas la mesure reste valable quand l'affichage est plafonné (ex. panneau limité à 30 Hz).
 */
export default class PerfOverlay {
    private el: HTMLElement;
    private frames = 0;
    private frameTimes: number[] = [];
    private gpuTimes: number[] = [];
    private lastFrame = performance.now();
    private lastRefresh = performance.now();
    private gpuPending = false;
    /** Frames rendues depuis la dernière lecture des timestamps. */
    private framesSinceResolve = 0;
    private useTimestamps: boolean;

    static isEnabled(mode: 'game' | 'editor') {
        const param = new URLSearchParams(window.location.search).get('perf');
        if (param !== null) return param !== '0' && param !== 'false';
        return import.meta.env.DEV && mode === 'game';
    }

    constructor(private renderer: WebGPURenderer) {
        this.useTimestamps = (renderer.backend as { trackTimestamp?: boolean }).trackTimestamp === true;
        this.el = document.createElement('pre');
        Object.assign(this.el.style, {
            position: 'fixed',
            left: '8px',
            bottom: '8px',
            margin: '0',
            padding: '6px 8px',
            font: '11px/1.35 ui-monospace, Menlo, monospace',
            color: '#d8ffd8',
            background: 'rgba(0, 0, 0, 0.7)',
            borderRadius: '4px',
            pointerEvents: 'none',
            zIndex: '1000',
            whiteSpace: 'pre',
        });
        document.body.append(this.el);
    }

    /** Encadre le rendu d'une frame. */
    measure(render: () => void) {
        const now = performance.now();
        this.frameTimes.push(now - this.lastFrame);
        this.lastFrame = now;
        this.frames++;

        const start = performance.now();
        render();
        if (this.useTimestamps) this.resolveTimestamps();
        else if (!this.gpuPending && this.frames % GPU_SAMPLE_EVERY === 0) this.sampleGpu(start);

        if (now - this.lastRefresh >= REFRESH_MS) this.refresh(now);
    }

    /** Durée GPU cumulée des passes rendues depuis la lecture précédente, ramenée à une frame. */
    private resolveTimestamps() {
        this.framesSinceResolve++;
        if (this.gpuPending) return;
        this.gpuPending = true;
        const frames = this.framesSinceResolve;
        this.framesSinceResolve = 0;
        this.renderer
            .resolveTimestampsAsync('render')
            .then((duration) => {
                if (typeof duration === 'number' && duration > 0) this.gpuTimes.push(duration / frames);
            })
            .finally(() => (this.gpuPending = false));
    }

    private sampleGpu(start: number) {
        const device = (this.renderer.backend as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device;
        if (!device) return; // repli WebGL : pas de mesure GPU
        this.gpuPending = true;
        device.queue.onSubmittedWorkDone().then(() => {
            this.gpuTimes.push(performance.now() - start);
            this.gpuPending = false;
        });
    }

    private refresh(now: number) {
        const elapsed = now - this.lastRefresh;
        const fps = (this.frameTimes.length * 1000) / elapsed;
        const avg = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
        const frameAvg = avg(this.frameTimes);
        const frameMax = Math.max(...this.frameTimes);
        const gpu = avg(this.gpuTimes);

        const canvas = this.renderer.domElement;
        const { render, memory } = this.renderer.info;
        const textures = (memory as { texturesSize?: number }).texturesSize ?? 0;

        this.el.textContent = [
            `${fps.toFixed(0).padStart(3)} FPS   frame ${frameAvg.toFixed(1)} ms (max ${frameMax.toFixed(0)})`,
            `GPU ${Number.isNaN(gpu) ? '—' : gpu.toFixed(1) + ' ms'} (${this.useTimestamps ? 'timestamps' : 'approx.'})`,
            `${canvas.width}×${canvas.height} @${this.renderer.getPixelRatio()}   ${render.drawCalls} draws`,
            `textures ${(textures / 1e6).toFixed(0)} Mo`,
        ].join('\n');

        this.frameTimes = [];
        this.gpuTimes = [];
        this.lastRefresh = now;
    }
}
