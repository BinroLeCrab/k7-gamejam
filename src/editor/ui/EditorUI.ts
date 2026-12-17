import { K7, K7Color } from '../../constant/K7';
import EditorEntity, { EntityKind, KIND_LABELS, hasCollision, isColorless } from '../EditorEntity';
import type { LevelListItem } from '../EditorApi';
import AtlasPicker from './AtlasPicker';
import { button, el } from './dom';
import { GRID_STEP } from '../EditorViewport';
import { boundsCenter, selectionBounds } from '../SelectionBox';
import { atlases } from '../../game/atlas/atlases';
import {
    SET_VARIANT_SLOTS,
    SET_Z_MAX,
    SET_Z_MIN,
    FULL_HITBOX,
    type Hitbox,
    type PlatformMovement,
    type PlatformType,
    type SetVariantSlot,
    type SetVariants,
} from '../../game/levels/types';

/** Modification d'un objet depuis l'inspecteur ou le clavier. */
export interface EntityChange {
    x?: number;
    y?: number;
    scale?: number;
    color?: K7Color;
    type?: PlatformType;
    movement?: Partial<PlatformMovement>;
    zIndex?: number;
    bloomIntensity?: number;
    /** null : retire la hitbox réglée (retour au sprite entier). */
    hitbox?: Hitbox | null;
}

/** Modification de plusieurs objets à la fois : centre de la sélection, facteur d'échelle, bloom. */
export interface SelectionChange {
    x?: number;
    y?: number;
    scaleFactor?: number;
    bloomIntensity?: number;
}

/** Actions que l'interface déclenche sur l'éditeur. */
export interface EditorActions {
    openLevel(name: string): void;
    createLevel(): void;
    renameLevel(): void;
    moveLevel(name: string, delta: -1 | 1): void;
    save(): void;
    test(): void;
    undo(): void;
    redo(): void;
    add(kind: 'platform' | 'orbe'): void;
    selectDoor(kind: 'entry' | 'exit'): void;
    addSet(): void;
    selectSet(id: string): void;
    toggleSetsLock(): void;
    toggleHelpers(): void;
    /** variant vide : retire la variante du calque (pour 'neutral' : retire toute la table). */
    setSetVariant(slot: SetVariantSlot, variant: string): void;
    updateEntity(entity: EditorEntity, change: EntityChange): void;
    updateSelection(change: SelectionChange): void;
    group(): void;
    ungroup(): void;
    togglePreview(): void;
    setFrame(atlasName: string, spriteName: string): void;
    toggleHitboxEdit(): void;
    duplicate(): void;
    remove(): void;
    setLayerPreview(color: K7Color): void;
}

export const LAYER_COLORS: K7Color[] = ['all', ...K7];
const COLOR_LABELS: Record<K7Color, string> = { all: 'Toutes', purple: 'Violet', yellow: 'Jaune', blue: 'Bleu' };
const VARIANT_LABELS: Record<SetVariantSlot, string> = { neutral: 'Neutre', purple: 'Violet', yellow: 'Jaune', blue: 'Bleu' };

/** Champ numérique : la valeur n'est appliquée que si elle est valide (sinon l'ancienne revient). */
function numberField(label: string, value: number, step: number, apply: (v: number) => void, min?: number) {
    const input = el('input', { type: 'number', step: String(step), value: String(value) });
    if (min !== undefined) input.min = String(min);
    input.addEventListener('change', () => {
        const v = parseFloat(input.value);
        if (Number.isFinite(v) && (min === undefined || v >= min)) apply(v);
        else input.value = String(value);
    });
    return el('label', { className: 'field' }, el('span', {}, label), input);
}

export default class EditorUI {
    root: HTMLElement;
    atlasPicker: AtlasPicker;

    private levelList = el('ul', { className: 'level-list' });
    private title = el('strong', { className: 'level-title' });
    private status = el('span', { className: 'status' });
    private inspector = el('div', { className: 'inspector' });
    private undoBtn: HTMLButtonElement;
    private redoBtn: HTMLButtonElement;
    private layerButtons = new Map<K7Color, HTMLButtonElement>();
    private previewBtn: HTMLButtonElement;
    private helpersBtn: HTMLButtonElement;
    private setList = el('ul', { className: 'set-list' });
    private lockBtn!: HTMLButtonElement;
    private setVariantFields = el('div', { className: 'set-variants' });

    constructor(private actions: EditorActions) {
        this.atlasPicker = new AtlasPicker((atlasName, spriteName) => actions.setFrame(atlasName, spriteName));
        this.undoBtn = button('↶ Annuler', actions.undo, { title: 'Ctrl/Cmd + Z' });
        this.redoBtn = button('↷ Rétablir', actions.redo, { title: 'Ctrl/Cmd + Maj + Z' });
        this.previewBtn = button('⟲ Animer', actions.togglePreview, {
            title: 'Aperçu du mouvement des plateformes mobiles (P)',
        });

        this.helpersBtn = button('', actions.toggleHelpers, {
            title: 'Affiche / masque la grille, les contours et les trajets (H)',
        });

        const topbar = el(
            'header',
            { className: 'editor-topbar' },
            el('a', { href: '/', className: 'back', title: 'Retour au jeu' }, '← Jeu'),
            this.title,
            this.status,
            el('div', { className: 'spacer' }),
            this.helpersBtn,
            this.previewBtn,
            this.undoBtn,
            this.redoBtn,
            button('💾 Sauvegarder', actions.save, { title: 'Ctrl/Cmd + S', className: 'primary' }),
            button('▶ Tester', actions.test, { title: 'Sauvegarde puis ouvre le jeu sur ce niveau' }),
        );

        const layers = el('div', { className: 'button-row' });
        for (const color of LAYER_COLORS) {
            const b = button(COLOR_LABELS[color], () => actions.setLayerPreview(color), {
                className: `color-${color}`,
            });
            this.layerButtons.set(color, b);
            layers.append(b);
        }

        const left = el(
            'aside',
            { className: 'editor-panel left' },
            el(
                'section',
                { className: 'panel-section' },
                el('h3', {}, 'Niveaux'),
                this.levelList,
                el(
                    'div',
                    { className: 'button-row' },
                    button('+ Nouveau', actions.createLevel),
                    button('Renommer', actions.renameLevel),
                ),
            ),
            el(
                'section',
                { className: 'panel-section' },
                el('h3', {}, 'Ajouter'),
                el(
                    'div',
                    { className: 'button-row' },
                    button('▭ Plateforme', () => actions.add('platform')),
                    button('● Orbe', () => actions.add('orbe')),
                ),
                el('h3', {}, 'Portes'),
                el(
                    'div',
                    { className: 'button-row' },
                    button('Entrée', () => actions.selectDoor('entry'), { className: 'door-entry' }),
                    button('Sortie', () => actions.selectDoor('exit'), { className: 'door-exit' }),
                ),
            ),
            el(
                'section',
                { className: 'panel-section' },
                el('h3', {}, 'Décors'),
                el(
                    'div',
                    { className: 'button-row' },
                    button('🖼 + Décor', actions.addSet, { className: 'set', title: 'Ajoute un décor au centre de la vue' }),
                    (this.lockBtn = button('🔓 Libres', actions.toggleSetsLock, {
                        title: 'Verrouillés : les décors ne se sélectionnent plus en cliquant dans la vue (utilise la liste)',
                    })),
                ),
                this.setList,
                el('h4', {}, 'Variantes par calque'),
                this.setVariantFields,
            ),
            el(
                'section',
                { className: 'panel-section' },
                el('h3', {}, 'Aperçu des calques'),
                layers,
            ),
            el(
                'section',
                { className: 'panel-section help' },
                el('h3', {}, 'Raccourcis'),
                el(
                    'ul',
                    {},
                    el('li', {}, 'Glisser un objet : déplacer (magnétisme ' + GRID_STEP + ', Maj = libre)'),
                    el('li', {}, 'Cmd/Ctrl+clic : ajouter / retirer de la sélection · Ctrl+A : tout'),
                    el('li', {}, 'Maj+glisser le vide : sélection rectangle'),
                    el('li', {}, 'Ctrl+G : grouper · Ctrl+Maj+G : dégrouper'),
                    el('li', {}, 'Alt+clic : un seul objet d’un groupe'),
                    el('li', {}, 'Carré jaune : redimensionner la sélection (pas 5 %, Maj = libre)'),
                    el('li', {}, 'Glisser le vide / clic droit : déplacer la vue'),
                    el('li', {}, 'Molette : zoom'),
                    el('li', {}, 'Flèches : décaler (Maj = 1 unité)'),
                    el('li', {}, 'Suppr : supprimer · Ctrl+D : dupliquer'),
                    el('li', {}, 'Ctrl+Z / Ctrl+Maj+Z · Ctrl+S · Échap'),
                    el('li', {}, 'P : animer les plateformes mobiles'),
                    el('li', {}, 'H : afficher / masquer les repères'),
                    el('li', {}, 'B : régler la hitbox (coins rouges, Maj = libre)'),
                ),
            ),
        );

        const right = el(
            'aside',
            { className: 'editor-panel right' },
            el('section', { className: 'panel-section' }, el('h3', {}, 'Objet sélectionné'), this.inspector),
            this.atlasPicker.root,
        );

        this.root = el('div', { id: 'editor' }, topbar, left, right);
        document.body.append(this.root);
        this.renderInspector([]);
    }

    setTitle(name: string, dirty: boolean) {
        this.title.textContent = (dirty ? '● ' : '') + name;
        this.title.title = dirty ? 'Modifications non sauvegardées' : '';
        document.title = `${dirty ? '● ' : ''}${name} · Éditeur K7`;
    }

    setStatus(message: string, type: 'info' | 'success' | 'error' = 'info') {
        this.status.textContent = message;
        this.status.className = `status ${type}`;
    }

    setHistoryState(canUndo: boolean, canRedo: boolean) {
        this.undoBtn.disabled = !canUndo;
        this.redoBtn.disabled = !canRedo;
    }

    setPreviewState(on: boolean) {
        this.previewBtn.textContent = on ? '■ Arrêter' : '⟲ Animer';
        this.previewBtn.classList.toggle('active', on);
    }

    setHelpersVisible(visible: boolean) {
        this.helpersBtn.textContent = visible ? '▦ Repères' : '▢ Repères masqués';
        this.helpersBtn.classList.toggle('active', !visible);
    }

    setSetsLocked(locked: boolean) {
        this.lockBtn.textContent = locked ? '🔒 Verrouillés' : '🔓 Libres';
        this.lockBtn.classList.toggle('active', locked);
    }

    /** Liste des décors, du plus en avant au plus en arrière. */
    renderSets(sets: EditorEntity[], selection: EditorEntity[]) {
        const sorted = [...sets].sort((a, b) => b.z - a.z);
        this.setList.replaceChildren(
            ...sorted.map((set) => {
                const label = `${set.data.spriteName.replace(/\.png$/i, '')} · z ${set.z}`;
                return el(
                    'li',
                    { className: selection.includes(set) ? 'active' : '' },
                    button(label, () => this.actions.selectSet(set.id), { title: `${set.id} (${set.data.atlasName})` }),
                );
            }),
        );
        if (!sets.length) this.setList.append(el('li', { className: 'hint' }, 'Aucun décor.'));
    }

    /** Table des variantes du niveau : une liste par calque, parmi les variantes déclarées dans les atlas. */
    renderSetVariants(variants: SetVariants | undefined, names: string[]) {
        if (!names.length) {
            this.setVariantFields.replaceChildren(el('p', { className: 'hint' }, 'Aucun atlas n’a de variantes.'));
            return;
        }
        const fields = SET_VARIANT_SLOTS.map((slot) => {
            const value = variants?.[slot] ?? '';
            const empty = slot === 'neutral' ? 'Aucune (texture fixe)' : 'Comme neutre';
            const select = el(
                'select',
                { disabled: slot !== 'neutral' && !variants },
                el('option', { value: '', selected: value === '' }, empty),
                ...names.map((n) => el('option', { value: n, selected: n === value }, n)),
            );
            select.addEventListener('change', () => this.actions.setSetVariant(slot, select.value));
            return el('label', { className: 'field' }, el('span', {}, VARIANT_LABELS[slot]), select);
        });
        this.setVariantFields.replaceChildren(
            ...fields,
            el('p', { className: 'hint' }, 'Valable pour tous les décors du niveau dont l’atlas a la variante.'),
        );
    }

    setLayerPreview(color: K7Color) {
        this.layerButtons.forEach((b, c) => b.classList.toggle('active', c === color));
    }

    renderLevels(levels: LevelListItem[], current: string | null) {
        this.levelList.replaceChildren(
            ...levels.map((level, i) => {
                const item = el(
                    'li',
                    { className: level.name === current ? 'active' : '' },
                    el(
                        'button',
                        {
                            className: 'level-name',
                            title: level.listed ? '' : "Absent de levels.ts : il sera ajouté à la sauvegarde",
                        },
                        level.name + (level.listed ? '' : ' (non listé)'),
                    ),
                    button('↑', () => this.actions.moveLevel(level.name, -1), {
                        disabled: !level.listed || i === 0,
                        title: 'Jouer plus tôt',
                    }),
                    button('↓', () => this.actions.moveLevel(level.name, 1), {
                        disabled: !level.listed || !levels[i + 1]?.listed,
                        title: 'Jouer plus tard',
                    }),
                );
                item.querySelector('.level-name')!.addEventListener('click', () => this.actions.openLevel(level.name));
                return item;
            }),
        );
    }

    /** Affiche les propriétés de la sélection. Appelé aussi pendant un déplacement. */
    renderInspector(selection: EditorEntity[]) {
        const entity = selection.length === 1 ? selection[0] : null;
        this.atlasPicker.setCurrent(entity ? { atlasName: entity.data.atlasName, spriteName: entity.data.spriteName } : null);

        if (!selection.length) {
            this.inspector.replaceChildren(
                el('p', { className: 'hint' }, 'Clique sur un objet, ou ajoute-en un depuis le panneau de gauche.'),
            );
            return;
        }
        if (!entity) {
            this.renderSelection(selection);
            return;
        }

        const { data, kind } = entity;
        const fields: (HTMLElement | false)[] = [
            el('p', { className: `kind kind-${kind}` }, KIND_LABELS[kind as EntityKind]),
            el('p', { className: 'id' }, data.id),
            !!data.group &&
            el(
                'div',
                { className: 'group-info' },
                el('span', { className: 'hint' }, `Dans le groupe ${data.group}`),
                button('Retirer du groupe', this.actions.ungroup, { title: 'Ctrl/Cmd + Maj + G' }),
            ),
            el(
                'div',
                { className: 'field-row' },
                numberField('X', data.position.x, GRID_STEP, (x) => this.actions.updateEntity(entity, { x })),
                numberField('Y', data.position.y, GRID_STEP, (y) => this.actions.updateEntity(entity, { y })),
            ),
            numberField('Échelle', data.scale, 0.05, (scale) => this.actions.updateEntity(entity, { scale }), 0.01),
            numberField(
                'Bloom (0 = aucun)',
                entity.bloomIntensity,
                0.1,
                (bloomIntensity) => this.actions.updateEntity(entity, { bloomIntensity }),
                0,
            ),
            !isColorless(kind) &&
            (() => {
                const select = el(
                    'select',
                    {},
                    ...LAYER_COLORS.map((c) => el('option', { value: c, selected: c === data.color }, COLOR_LABELS[c])),
                );
                select.addEventListener('change', () =>
                    this.actions.updateEntity(entity, { color: select.value as K7Color }),
                );
                return el('label', { className: 'field' }, el('span', {}, 'Couleur K7'), select);
            })(),
            el('p', { className: 'frame' }, `${data.atlasName} / ${data.spriteName}`),
            kind === 'set' &&
            (() => {
                const variants = Object.keys(atlases.find((a) => a.name === data.atlasName)?.variants ?? {});
                const text = variants.length ? `Variantes : ${variants.join(', ')}` : 'Pas de variantes : texture fixe.';
                return el('p', { className: 'hint' }, text);
            })(),
            kind === 'set' &&
            numberField(
                'Profondeur (z-index)',
                entity.z,
                0.1,
                (zIndex) => this.actions.updateEntity(entity, { zIndex }),
                SET_Z_MIN,
            ),
            kind === 'set' &&
            el('p', { className: 'hint' }, `Négatif : derrière les plateformes. Positif : devant (max ${SET_Z_MAX}).`),
            hasCollision(kind) && this.renderHitboxFields(entity),
            kind === 'platform' && this.renderPlatformFields(entity, numberField),
            (kind === 'platform' || kind === 'orbe' || kind === 'set') &&
            el(
                'div',
                { className: 'button-row' },
                button('Dupliquer', this.actions.duplicate),
                button('Supprimer', this.actions.remove, { className: 'danger' }),
            ),
        ];
        this.inspector.replaceChildren(...fields.filter((f): f is HTMLElement => !!f));
    }

    /** Zone de collision : en pourcentage de la taille du sprite (décalage du centre et taille). */
    private renderHitboxFields(entity: EditorEntity) {
        const hb = entity.data.hitbox ?? FULL_HITBOX;
        const editing = entity.editingHitbox;
        const pct = (v: number) => Math.round(v * 1000) / 10;
        const set = (change: Partial<Hitbox>) =>
            this.actions.updateEntity(entity, { hitbox: { ...hb, ...change } });
        return el(
            'div',
            { className: 'hitbox-fields' },
            el('h4', {}, 'Hitbox'),
            el(
                'div',
                { className: 'button-row' },
                button(editing ? '✓ Terminer' : '✎ Régler dans la vue', this.actions.toggleHitboxEdit, {
                    title: 'B',
                    className: editing ? 'active' : '',
                }),
                button('Sprite entier', () => this.actions.updateEntity(entity, { hitbox: null }), {
                    disabled: !entity.data.hitbox,
                    title: 'Revenir à une hitbox de la taille du sprite',
                }),
            ),
            el(
                'div',
                { className: 'field-row' },
                numberField('Décalage X %', pct(hb.x), 1, (x) => set({ x: x / 100 })),
                numberField('Décalage Y %', pct(hb.y), 1, (y) => set({ y: y / 100 })),
            ),
            el(
                'div',
                { className: 'field-row' },
                numberField('Largeur %', pct(hb.w), 1, (w) => set({ w: w / 100 }), 1),
                numberField('Hauteur %', pct(hb.h), 1, (h) => set({ h: h / 100 }), 1),
            ),
            editing &&
                el(
                    'p',
                    { className: 'hint' },
                    'Glisse un coin rouge pour redimensionner, l’intérieur pour déplacer. Échap ou B pour terminer.',
                ),
        );
    }

    /** Plusieurs objets : centre, facteur d'échelle et bloom communs, groupement. */
    private renderSelection(selection: EditorEntity[]) {
        const groups = [...new Set(selection.map((e) => e.group))];
        const group = groups.length === 1 ? groups[0] : undefined;
        const center = boundsCenter(selectionBounds(selection)!);
        const r = (v: number) => Math.round(v * 1000) / 1000;
        const counts = Object.entries(
            selection.reduce<Record<string, number>>((acc, e) => {
                const label = KIND_LABELS[e.kind];
                acc[label] = (acc[label] ?? 0) + 1;
                return acc;
            }, {}),
        ).map(([label, n]) => `${n} × ${label}`);
        const blooms = [...new Set(selection.map((e) => e.bloomIntensity))];
        const update = (change: SelectionChange) => this.actions.updateSelection(change);

        this.inspector.replaceChildren(
            el('p', { className: 'kind kind-group' }, group ? `Groupe · ${selection.length} objets` : `${selection.length} objets`),
            el('p', { className: 'id' }, group ?? counts.join(', ')),
            group ? el('p', { className: 'hint' }, counts.join(', ')) : '',
            el(
                'div',
                { className: 'field-row' },
                numberField('X centre', r(center.x), GRID_STEP, (x) => update({ x })),
                numberField('Y centre', r(center.y), GRID_STEP, (y) => update({ y })),
            ),
            numberField('Échelle × (1 = inchangée)', 1, 0.05, (scaleFactor) => update({ scaleFactor }), 0.01),
            numberField(
                blooms.length === 1 ? 'Bloom (0 = aucun)' : 'Bloom (valeurs différentes)',
                blooms[0],
                0.1,
                (bloomIntensity) => update({ bloomIntensity }),
                0,
            ),
            el(
                'div',
                { className: 'button-row' },
                group
                    ? button('Dégrouper', this.actions.ungroup, { title: 'Ctrl/Cmd + Maj + G' })
                    : button('Grouper', this.actions.group, { title: 'Ctrl/Cmd + G', className: 'primary' }),
                button('Dupliquer', this.actions.duplicate),
                button('Supprimer', this.actions.remove, { className: 'danger' }),
            ),
            el(
                'p',
                { className: 'hint' },
                'Glisse un objet pour tout déplacer, ou le carré jaune pour redimensionner autour du centre. Alt+clic : un seul objet du groupe.',
            ),
        );
    }

    /** Type de plateforme et, pour une plateforme mobile, réglages du trajet. */
    private renderPlatformFields(
        entity: EditorEntity,
        number: (label: string, value: number, step: number, apply: (v: number) => void, min?: number) => HTMLElement,
    ) {
        const update = (change: EntityChange) => this.actions.updateEntity(entity, change);
        const select = <T extends string>(label: string, value: T, options: [T, string][], apply: (v: T) => void) => {
            const s = el('select', {}, ...options.map(([v, l]) => el('option', { value: v, selected: v === value }, l)));
            s.addEventListener('change', () => apply(s.value as T));
            return el('label', { className: 'field' }, el('span', {}, label), s);
        };

        const type = entity.data.type ?? 'static';
        const section = el(
            'div',
            { className: 'platform-fields' },
            select<PlatformType>('Type', type, [['static', 'Statique'], ['moving', 'Mobile']], (t) => update({ type: t })),
        );
        const m = entity.data.movement;
        if (type !== 'moving' || !m) return section;

        const path = m.path;
        const setPath = (next: typeof path) => update({ movement: { path: next } });
        const points = el(
            'div',
            { className: 'path-points' },
            ...path.map((p, i) =>
                el(
                    'div',
                    { className: 'field-row path-point' },
                    el('span', { className: 'point-index' }, String(i + 1)),
                    number('ΔX', p.x, GRID_STEP, (x) => setPath(path.map((q, j) => (j === i ? { ...q, x } : q)))),
                    number('ΔY', p.y, GRID_STEP, (y) => setPath(path.map((q, j) => (j === i ? { ...q, y } : q)))),
                    button('✕', () => setPath(path.filter((_, j) => j !== i)), {
                        className: 'danger',
                        title: 'Retirer ce point',
                        disabled: path.length <= 1,
                    }),
                ),
            ),
        );

        section.append(
            el('h4', {}, 'Mouvement'),
            el(
                'div',
                { className: 'field-row' },
                number('Vitesse (u/s)', m.speed, 0.1, (speed) => update({ movement: { speed } }), 0.01),
                number('Délai (s)', m.delay, 0.1, (delay) => update({ movement: { delay } }), 0),
            ),
            el(
                'div',
                { className: 'field-row' },
                number('Pause (s)', m.pause, 0.1, (pause) => update({ movement: { pause } }), 0),
                select('Mode', m.mode, [['pingpong', 'Aller-retour'], ['loop', 'Boucle']], (mode) =>
                    update({ movement: { mode } }),
                ),
            ),
            select('Accélération', m.ease, [['inOut', 'Douce (inOut)'], ['linear', 'Constante']], (ease) =>
                update({ movement: { ease } }),
            ),
            el('h4', {}, 'Trajet (relatif au départ)'),
            points,
            button('+ Point', () => {
                const last = path[path.length - 1] ?? { x: 0, y: 0 };
                setPath([...path, { x: last.x + 1, y: last.y }]);
            }),
            el('p', { className: 'hint' }, 'Glisse les carrés orange dans la vue pour placer les points.'),
        );
        return section;
    }
}
