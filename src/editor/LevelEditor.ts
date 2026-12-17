import Game from '../game/Game';
import { atlases } from '../game/atlas/atlases';
import type { K7Color } from '../constant/K7';
import { DEFAULT_SET_Z, LevelDesc, SetVariantSlot, Vec2 } from '../game/levels/types';
import EditorLevel from './EditorLevel';
import EditorEntity, { isColorless, isDoor } from './EditorEntity';
import EditorViewport, { GRID_STEP, snap } from './EditorViewport';
import EditorUI, { EditorActions, EntityChange } from './ui/EditorUI';
import { EditorApi, LEVEL_NAME_RE, LevelListItem } from './EditorApi';
import './editor.scss';

const HISTORY_LIMIT = 100;

/**
 * Éditeur de niveaux (accessible sur /editor en dev).
 * Charge une description de niveau, permet d'ajouter / déplacer / modifier ses objets
 * et la sauvegarde dans src/game/levels/<nom>/description.ts via le plugin Vite.
 */
export default class LevelEditor implements EditorActions {
    game: Game;
    viewport!: EditorViewport;
    ui!: EditorUI;
    level: EditorLevel | null = null;
    levels: LevelListItem[] = [];
    selected: EditorEntity | null = null;
    layerPreview: K7Color = 'all';
    /** Décors non attrapables à la souris (sauf le décor sélectionné) : pratique avec un grand fond. */
    setsLocked = localStorage.getItem('k7-editor-sets-locked') === 'true';
    helpersVisible = localStorage.getItem('k7-editor-helpers-hidden') !== 'true';

    /** Historique : instantanés JSON de la description. */
    private history: string[] = [];
    private historyIndex = -1;
    private savedSnapshot = '';

    /** handle : index du point de trajet déplacé, sinon c'est l'objet entier. */
    private drag: { entity: EditorEntity; offset: Vec2; moved: boolean; handle: number } | null = null;

    /** Aperçu animé des plateformes mobiles : temps écoulé, ou null si arrêté. */
    private previewTime: number | null = null;
    private lastFrame = performance.now();

    constructor() {
        // Le jeu n'est pas lancé : on ne crée que ce dont les sprites ont besoin (atlas, ppu).
        this.game = Game.instance ?? new Game();
    }

    async init() {
        document.body.classList.add('editor-mode');
        this.game.atlasManager = await this.game.createAtlasLoader();
        // l'éditeur peut afficher n'importe quelle variante : toutes chargées
        await this.game.atlasManager.loadVariants(this.game.atlasManager.variantNames);
        this.viewport = new EditorViewport();
        this.ui = new EditorUI(this);
        this.ui.setLayerPreview(this.layerPreview);
        this.ui.setSetsLocked(this.setsLocked);
        this.applyHelpers();
        await this.ui.atlasPicker.load();
        this.setupEvents();

        await this.refreshLevels();
        const requested = new URLSearchParams(window.location.search).get('level');
        const first = this.levels.find((l) => l.name === requested) ?? this.levels[0];
        if (first) await this.openLevel(first.name, true);
        else this.ui.setStatus('Aucun niveau : crée-en un avec « + Nouveau ».');
    }

    update() {
        const now = performance.now();
        const dt = (now - this.lastFrame) / 1000;
        this.lastFrame = now;
        if (this.previewTime === null || !this.level) return;
        this.previewTime += Math.min(dt, 1 / 15);
        this.level.entities.forEach((e) => e.preview(this.previewTime));
    }

    togglePreview = () => {
        this.setPreview(this.previewTime === null);
    };

    private setPreview(on: boolean) {
        if (on === (this.previewTime !== null)) return;
        this.previewTime = on ? 0 : null;
        if (!on) this.level?.entities.forEach((e) => e.preview(null));
        this.ui.setPreviewState(on);
    }

    /* ---------------------------------------------------------------------- */
    /*  Niveaux                                                               */
    /* ---------------------------------------------------------------------- */

    get isDirty() {
        return this.level !== null && this.history[this.historyIndex] !== this.savedSnapshot;
    }

    private confirmDiscard() {
        return !this.isDirty || window.confirm('Des modifications ne sont pas sauvegardées. Les abandonner ?');
    }

    async refreshLevels() {
        this.levels = await EditorApi.listLevels();
        this.ui.renderLevels(this.levels, this.level?.name ?? null);
    }

    openLevel = async (name: string, force = false) => {
        if (!force && name === this.level?.name) return;
        if (!force && !this.confirmDiscard()) return;
        try {
            const desc = await EditorApi.loadLevel(name);
            this.setLevel({ ...desc, name });
            this.resetHistory();
            const entry = this.level!.ofKind('entry')[0];
            if (entry) this.viewport.focus(entry.data.position);
            window.history.replaceState(null, '', `/editor?level=${encodeURIComponent(name)}`);
            this.ui.setStatus(`Niveau « ${name} » chargé.`);
        } catch (err) {
            console.error(err);
            this.ui.setStatus(`Impossible de charger « ${name} » : ${(err as Error).message}`, 'error');
        }
        this.ui.renderLevels(this.levels, this.level?.name ?? null);
    };

    /** Remplace les objets affichés par ceux de la description. */
    private setLevel(desc: LevelDesc, selectedId?: string | null) {
        this.setPreview(false);
        this.level?.dispose();
        this.selected = null;
        this.level = new EditorLevel(desc);
        this.applyLayerPreview();
        this.renderSetVariants();
        this.select(this.level.find(selectedId) ?? null);
        this.updateTitle();
    }

    createLevel = async () => {
        if (!this.confirmDiscard()) return;
        const name = this.askLevelName('Nom du nouveau niveau (minuscules, chiffres, - ou _) :');
        if (!name) return;
        const [atlas] = atlases;
        const desc = EditorLevel.createEmptyDesc(name, atlas.name, atlas.atlasData.frames[0].filename);
        try {
            await EditorApi.saveLevel(desc, true);
            await this.refreshLevels();
            await this.openLevel(name, true);
            this.ui.setStatus(`Niveau « ${name} » créé.`, 'success');
        } catch (err) {
            this.ui.setStatus((err as Error).message, 'error');
        }
    };

    renameLevel = async () => {
        if (!this.level) return;
        if (this.isDirty) {
            this.ui.setStatus('Sauvegarde le niveau avant de le renommer.', 'error');
            return;
        }
        const oldName = this.level.name;
        const name = this.askLevelName(`Nouveau nom pour « ${oldName} » :`, oldName);
        if (!name || name === oldName) return;
        try {
            await EditorApi.renameLevel(oldName, name);
            await this.refreshLevels();
            await this.openLevel(name, true);
            this.ui.setStatus(`« ${oldName} » renommé en « ${name} ».`, 'success');
        } catch (err) {
            this.ui.setStatus((err as Error).message, 'error');
        }
    };

    private askLevelName(message: string, initial = '') {
        const name = window.prompt(message, initial)?.trim();
        if (!name) return null;
        if (!LEVEL_NAME_RE.test(name)) {
            this.ui.setStatus(`Nom invalide : « ${name} ». Utilise a-z, 0-9, - et _.`, 'error');
            return null;
        }
        if (name !== initial && this.levels.some((l) => l.name === name)) {
            this.ui.setStatus(`Le niveau « ${name} » existe déjà.`, 'error');
            return null;
        }
        return name;
    }

    moveLevel = async (name: string, delta: -1 | 1) => {
        const order = this.levels.filter((l) => l.listed).map((l) => l.name);
        const i = order.indexOf(name);
        const j = i + delta;
        if (i === -1 || j < 0 || j >= order.length) return;
        [order[i], order[j]] = [order[j], order[i]];
        try {
            await EditorApi.setOrder(order);
            await this.refreshLevels();
        } catch (err) {
            this.ui.setStatus((err as Error).message, 'error');
        }
    };

    save = async () => {
        if (!this.level) return false;
        try {
            const snapshot = this.history[this.historyIndex];
            await EditorApi.saveLevel(JSON.parse(snapshot));
            this.savedSnapshot = snapshot;
            this.updateTitle();
            if (!this.levels.find((l) => l.name === this.level!.name)?.listed) await this.refreshLevels();
            this.ui.setStatus(`Niveau « ${this.level.name} » sauvegardé.`, 'success');
            return true;
        } catch (err) {
            this.ui.setStatus(`Échec de la sauvegarde : ${(err as Error).message}`, 'error');
            return false;
        }
    };

    test = async () => {
        if (!this.level) return;
        if (this.isDirty && !(await this.save())) return;
        window.open(`/?level=${encodeURIComponent(this.level.name)}`, 'k7-game');
    };

    /* ---------------------------------------------------------------------- */
    /*  Historique                                                            */
    /* ---------------------------------------------------------------------- */

    private resetHistory() {
        const snapshot = JSON.stringify(this.level!.toDesc());
        this.history = [snapshot];
        this.historyIndex = 0;
        this.savedSnapshot = snapshot;
        this.updateTitle();
    }

    /** Enregistre l'état courant dans l'historique (après chaque modification terminée). */
    private commit() {
        if (!this.level) return;
        const snapshot = JSON.stringify(this.level.toDesc());
        if (snapshot === this.history[this.historyIndex]) return;
        this.history = this.history.slice(0, this.historyIndex + 1);
        this.history.push(snapshot);
        if (this.history.length > HISTORY_LIMIT) this.history.shift();
        this.historyIndex = this.history.length - 1;
        this.updateTitle();
    }

    undo = () => this.restore(this.historyIndex - 1);
    redo = () => this.restore(this.historyIndex + 1);

    private restore(index: number) {
        if (!this.level || index < 0 || index >= this.history.length) return;
        this.historyIndex = index;
        this.setLevel(JSON.parse(this.history[index]), this.selected?.id);
    }

    private updateTitle() {
        this.renderSets();
        this.ui.setTitle(this.level?.name ?? 'Aucun niveau', this.isDirty);
        this.ui.setHistoryState(this.historyIndex > 0, this.historyIndex < this.history.length - 1);
    }

    /* ---------------------------------------------------------------------- */
    /*  Objets                                                                */
    /* ---------------------------------------------------------------------- */

    select(entity: EditorEntity | null) {
        this.selected?.setSelected(false);
        this.selected = entity;
        entity?.setSelected(true);
        this.ui.renderInspector(entity);
        this.renderSets();
    }

    private renderSets() {
        this.ui.renderSets(this.level?.ofKind('set') ?? [], this.selected);
    }

    add = (kind: 'platform' | 'orbe') => {
        if (!this.level) return;
        // reprend le visuel du dernier objet du même type, sinon la première frame de l'atlas
        const last = this.level.ofKind(kind).at(-1);
        const [atlas] = atlases;
        const entity = this.level.add(kind, {
            id: this.level.newId(kind),
            atlasName: last?.data.atlasName ?? atlas.name,
            spriteName: last?.data.spriteName ?? atlas.atlasData.frames[0].filename,
            position: this.viewport.getCenter(),
            scale: last?.data.scale ?? 1,
            color: last?.data.color ?? 'all',
        });
        this.applyLayerPreview();
        this.select(entity);
        this.commit();
    };

    /** Ajoute un décor au centre de la vue (premier visuel de l'atlas « bg » s'il existe, sinon le dernier décor). */
    addSet = () => {
        if (!this.level) return;
        const last = this.level.ofKind('set').at(-1);
        const atlas = atlases.find((a) => a.name === 'bg') ?? atlases[0];
        const entity = this.level.add('set', {
            id: this.level.newId('set'),
            atlasName: last?.data.atlasName ?? atlas.name,
            spriteName: last?.data.spriteName ?? atlas.atlasData.frames[0].filename,
            position: this.viewport.getCenter(),
            scale: last?.data.scale ?? 1,
            color: 'all',
            zIndex: last?.data.zIndex ?? DEFAULT_SET_Z,
        });
        this.applyLayerPreview();
        this.select(entity);
        this.commit();
    };

    /** Sélectionne un décor depuis la liste (utile quand il est caché ou verrouillé). */
    selectSet = (id: string) => {
        const entity = this.level?.find(id);
        if (!entity) return;
        this.select(entity);
        this.viewport.focus(entity.data.position);
    };

    toggleSetsLock = () => {
        this.setsLocked = !this.setsLocked;
        localStorage.setItem('k7-editor-sets-locked', String(this.setsLocked));
        this.ui.setSetsLocked(this.setsLocked);
    };

    setSetVariant = (slot: SetVariantSlot, variant: string) => {
        if (!this.level) return;
        let variants = this.level.setVariants ? { ...this.level.setVariants } : undefined;
        if (slot === 'neutral') variants = variant ? { ...variants, neutral: variant } : undefined;
        else if (variants) {
            if (variant) variants[slot] = variant;
            else delete variants[slot];
        }
        this.level.updateSetVariants(variants, this.layerPreview);
        this.renderSetVariants();
        this.commit();
    };

    private renderSetVariants() {
        this.ui.renderSetVariants(this.level?.setVariants, this.game.atlasManager.variantNames);
    }

    toggleHelpers = () => {
        this.helpersVisible = !this.helpersVisible;
        localStorage.setItem('k7-editor-helpers-hidden', String(!this.helpersVisible));
        this.applyHelpers();
    };

    /** Grille, contours et trajets : masqués pour voir le niveau tel qu'en jeu. */
    private applyHelpers() {
        EditorEntity.helpersVisible = this.helpersVisible;
        this.viewport.setGridVisible(this.helpersVisible);
        this.level?.entities.forEach((e) => e.refresh());
        this.ui.setHelpersVisible(this.helpersVisible);
    }

    selectDoor = (kind: 'entry' | 'exit') => {
        const door = this.level?.ofKind(kind)[0];
        if (!door) return;
        this.select(door);
        this.viewport.focus(door.data.position);
    };

    updateEntity = (entity: EditorEntity, change: EntityChange) => {
        this.setPreview(false);
        if (change.type !== undefined) entity.setPlatformType(change.type);
        if (change.movement !== undefined) entity.setMovement(change.movement);
        if (change.x !== undefined || change.y !== undefined) {
            entity.setPosition(change.x ?? entity.data.position.x, change.y ?? entity.data.position.y);
        }
        if (change.scale !== undefined) entity.setScale(change.scale);
        if (change.zIndex !== undefined) entity.setZIndex(change.zIndex);
        if (change.bloomIntensity !== undefined) entity.setBloomIntensity(change.bloomIntensity);
        if (change.color !== undefined) {
            entity.setColor(change.color);
            this.applyLayerPreview();
        }
        this.ui.renderInspector(entity);
        this.commit();
    };

    setFrame = (atlasName: string, spriteName: string) => {
        if (!this.selected) return;
        try {
            this.selected.setFrame(atlasName, spriteName);
        } catch (err) {
            this.ui.setStatus((err as Error).message, 'error');
            return;
        }
        this.ui.renderInspector(this.selected);
        this.commit();
    };

    duplicate = () => {
        const source = this.selected;
        if (!this.level || !source || isDoor(source.kind)) return;
        const entity = this.level.add(source.kind, {
            ...source.data,
            id: this.level.newId(source.kind),
            position: { x: source.data.position.x + GRID_STEP * 2, y: source.data.position.y },
        });
        this.applyLayerPreview();
        this.select(entity);
        this.commit();
    };

    remove = () => {
        const entity = this.selected;
        if (!this.level || !entity) return;
        if (isDoor(entity.kind)) {
            this.ui.setStatus('Les portes ne peuvent pas être supprimées : déplace-les.', 'error');
            return;
        }
        this.select(null);
        this.level.remove(entity);
        this.commit();
    };

    setLayerPreview = (color: K7Color) => {
        this.layerPreview = color;
        this.ui.setLayerPreview(color);
        this.applyLayerPreview(true);
    };

    /**
     * Avec un calque choisi, atténue les objets colorés d'une autre couleur et affiche la variante de ce calque sur les décors.
     * `animate` : joue la transition des décors comme en jeu (changement de calque uniquement).
     */
    private applyLayerPreview(animate = false) {
        this.level?.entities.forEach((e) => {
            if (e.kind === 'set') return e.previewLayer(this.layerPreview, animate);
            const color = isColorless(e.kind) ? 'all' : e.data.color;
            e.setDimmed(this.layerPreview !== 'all' && color !== 'all' && color !== this.layerPreview);
        });
    }

    /* ---------------------------------------------------------------------- */
    /*  Souris et clavier                                                     */
    /* ---------------------------------------------------------------------- */

    private setupEvents() {
        const canvas = this.viewport.canvas;
        canvas.addEventListener('pointerdown', this.onPointerDown);
        window.addEventListener('pointermove', this.onPointerMove);
        window.addEventListener('pointerup', this.onPointerUp);
        window.addEventListener('keydown', this.onKeyDown);
        window.addEventListener('beforeunload', (e) => {
            if (this.isDirty) e.preventDefault();
        });
    }

    private onPointerDown = (e: PointerEvent) => {
        if (!this.level) return;
        if (e.button !== 0) {
            this.viewport.startPan(e);
            return;
        }
        const p = this.viewport.screenToWorld(e.clientX, e.clientY);
        this.setPreview(false);

        // Poignée d'un point de trajet de la plateforme mobile sélectionnée
        const handle = this.selected?.pickHandle(p) ?? -1;
        if (this.selected && handle !== -1) {
            const { x, y } = this.selected.data.movement!.path[handle];
            const origin = this.selected.data.position;
            this.drag = { entity: this.selected, offset: { x: p.x - (origin.x + x), y: p.y - (origin.y + y) }, moved: false, handle };
            return;
        }

        const hit = this.level.pick(p, this.selected, this.setsLocked);
        this.select(hit ?? null);
        if (hit) {
            const { x, y } = hit.data.position;
            this.drag = { entity: hit, offset: { x: p.x - x, y: p.y - y }, moved: false, handle: -1 };
        } else {
            this.viewport.startPan(e);
        }
    };

    private onPointerMove = (e: PointerEvent) => {
        if (this.viewport.movePan(e)) return;
        if (!this.drag) return;
        const p = this.viewport.screenToWorld(e.clientX, e.clientY);
        let x = p.x - this.drag.offset.x;
        let y = p.y - this.drag.offset.y;
        if (!e.shiftKey) {
            x = snap(x);
            y = snap(y);
        }
        const { entity, handle } = this.drag;
        const { position } = entity.data;
        if (handle !== -1) {
            // le point est stocké relativement au départ de la plateforme
            const offset = { x: x - position.x, y: y - position.y };
            const current = entity.data.movement!.path[handle];
            if (offset.x === current.x && offset.y === current.y) return;
            entity.setPathPoint(handle, offset);
        } else {
            if (x === position.x && y === position.y) return;
            entity.setPosition(x, y);
        }
        this.drag.moved = true;
        this.ui.renderInspector(this.drag.entity);
    };

    private onPointerUp = () => {
        this.viewport.endPan();
        if (this.drag?.moved) this.commit();
        this.drag = null;
    };

    private onKeyDown = (e: KeyboardEvent) => {
        const target = e.target as HTMLElement;
        if (target.closest('input, select, textarea')) return;
        const mod = e.metaKey || e.ctrlKey;
        const key = e.key.toLowerCase();

        if (mod && key === 's') {
            e.preventDefault();
            this.save();
        } else if (mod && key === 'z') {
            e.preventDefault();
            e.shiftKey ? this.redo() : this.undo();
        } else if (mod && key === 'y') {
            e.preventDefault();
            this.redo();
        } else if (mod && key === 'd') {
            e.preventDefault();
            this.duplicate();
        } else if (key === 'delete' || key === 'backspace') {
            e.preventDefault();
            this.remove();
        } else if (key === 'h' && !mod) {
            this.toggleHelpers();
        } else if (key === 'p' && !mod) {
            this.togglePreview();
        } else if (key === 'escape') {
            this.select(null);
        } else if (key.startsWith('arrow') && this.selected) {
            e.preventDefault();
            const step = e.shiftKey ? 1 : GRID_STEP;
            const { x, y } = this.selected.data.position;
            const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
            const dy = key === 'arrowdown' ? -step : key === 'arrowup' ? step : 0;
            this.updateEntity(this.selected, { x: x + dx, y: y + dy });
        }
    };
}

