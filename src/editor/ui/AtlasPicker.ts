import { atlases } from '../../game/atlas/atlases';
import { el } from './dom';

const THUMB = 72;

/**
 * Grille de vignettes des frames de chaque atlas.
 * Un clic sur une vignette appelle onPick(atlasName, spriteName).
 */
export default class AtlasPicker {
    root: HTMLElement;
    private select: HTMLSelectElement;
    private grid: HTMLElement;
    private variantsHint = el('p', { className: 'hint' });
    private images = new Map<string, HTMLImageElement>();
    private current: { atlasName: string; spriteName: string } | null = null;
    private enabled = false;

    constructor(private onPick: (atlasName: string, spriteName: string) => void) {
        this.select = el('select', {}, ...atlases.map((a) => el('option', { value: a.name }, a.name)));
        this.select.addEventListener('change', () => this.render());
        this.grid = el('div', { className: 'atlas-grid' });
        this.root = el(
            'section',
            { className: 'panel-section' },
            el('h3', {}, 'Visuel (atlas)'),
            el('label', { className: 'field' }, el('span', {}, 'Atlas'), this.select),
            this.variantsHint,
            this.grid,
        );
    }

    async load() {
        await Promise.all(
            atlases.map(
                (a) =>
                    new Promise<void>((resolve, reject) => {
                        const img = new Image();
                        img.onload = () => resolve();
                        img.onerror = () => reject(new Error(`Image d'atlas introuvable : ${a.resourcePath}`));
                        img.src = a.resourcePath;
                        this.images.set(a.name, img);
                    }),
            ),
        );
        this.render();
    }

    /** Frame de l'objet sélectionné, ou null si rien n'est sélectionné. */
    setCurrent(current: { atlasName: string; spriteName: string } | null) {
        const same =
            current?.atlasName === this.current?.atlasName &&
            current?.spriteName === this.current?.spriteName &&
            this.enabled === (current !== null);
        if (same) return;
        this.current = current;
        this.enabled = current !== null;
        if (current && this.select.value !== current.atlasName) this.select.value = current.atlasName;
        this.render();
    }

    private render() {
        const atlas = atlases.find((a) => a.name === this.select.value);
        const img = atlas && this.images.get(atlas.name);
        this.grid.replaceChildren();
        const variants = Object.keys(atlas?.variants ?? {});
        this.variantsHint.textContent = variants.length
            ? `Variantes : ${variants.join(', ')}. Une frame choisie vaut pour toutes.`
            : '';
        this.variantsHint.hidden = !variants.length;
        this.grid.classList.toggle('disabled', !this.enabled);
        if (!atlas || !img?.complete) return;

        for (const frame of atlas.atlasData.frames) {
            const { x, y, w, h } = frame.frame;
            const canvas = el('canvas', { width: THUMB, height: THUMB });
            const ratio = Math.min(THUMB / w, THUMB / h);
            const dw = w * ratio;
            const dh = h * ratio;
            canvas.getContext('2d')!.drawImage(img, x, y, w, h, (THUMB - dw) / 2, (THUMB - dh) / 2, dw, dh);

            const isCurrent =
                this.current?.atlasName === atlas.name && this.current?.spriteName === frame.filename;
            const button = el(
                'button',
                {
                    className: 'atlas-thumb' + (isCurrent ? ' active' : ''),
                    title: `${frame.filename} (${w}×${h})`,
                    disabled: !this.enabled,
                },
                canvas,
                el('span', {}, frame.filename.replace(/\.png$/i, '')),
            );
            button.addEventListener('click', () => this.onPick(atlas.name, frame.filename));
            this.grid.append(button);
        }
    }
}
