import Game from '../game/Game';
import { atlases } from '../game/atlas/atlases';
import type { K7Color } from '../constant/K7';
import { DEFAULT_SET_Z, LevelDesc, SetVariantSlot, Vec2 } from '../game/levels/types';
import EditorLevel from './EditorLevel';
import EditorEntity, { EntitySnapshot, hasCollision, isColorless, isDoor } from './EditorEntity';
import HitboxGizmo from './HitboxGizmo';
import EditorViewport, { GRID_STEP, snap } from './EditorViewport';
import EditorUI, { EditorActions, EntityChange, SelectionChange } from './ui/EditorUI';
import SelectionBox, { boundsCenter, boundsFromPoints, boundsIntersect, selectionBounds } from './SelectionBox';
import { EditorApi, LEVEL_NAME_RE, LevelListItem } from './EditorApi';
import './editor.scss';

const HISTORY_LIMIT = 100;
/** Groupe des décors d'un niveau : un décor ajouté le rejoint. */
const SETS_GROUP = 'group-decors';

const unique = <T>(list: T[]) => list.filter((v, i) => list.indexOf(v) === i);

/** Glisser en cours : un objet (ou la sélection), un point de trajet, la poignée de redimensionnement, un rectangle de sélection. */
type Drag =
    | {
          mode: 'move';
          anchor: EditorEntity;
          offset: Vec2;
          starts: Map<EditorEntity, Vec2>;
          moved: boolean;
          /** Sélection à garder si le clic n'a rien déplacé (clic sur un objet d'une sélection plus large). */
          reduceTo: EditorEntity[] | null;
      }
    | { mode: 'path'; entity: EditorEntity; offset: Vec2; handle: number; moved: boolean }
    | { mode: 'scale'; center: Vec2; startDistance: number; starts: Map<EditorEntity, EntitySnapshot>; moved: boolean }
    | { mode: 'marquee'; start: Vec2; base: EditorEntity[] }
    /** corner : coin de la hitbox déplacé (-1 : toute la zone, offset = point attrapé - centre). */
    | { mode: 'hitbox'; entity: EditorEntity; corner: number; anchor: Vec2; offset: Vec2; moved: boolean };

/** Magnétisme des bords de hitbox (unités monde), Maj = libre. */
const HITBOX_SNAP = GRID_STEP / 5;
const HITBOX_MIN = 0.02;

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
    /** Objets sélectionnés (un groupe entier quand on clique sur l'un de ses objets). */
    selection: EditorEntity[] = [];
    layerPreview: K7Color = 'all';
    /** Décors non attrapables à la souris (sauf le décor sélectionné) : pratique avec un grand fond. */
    setsLocked = localStorage.getItem('k7-editor-sets-locked') === 'true';
    helpersVisible = localStorage.getItem('k7-editor-helpers-hidden') !== 'true';

    /** Historique : instantanés JSON de la description. */
    private history: string[] = [];
    private historyIndex = -1;
    private savedSnapshot = '';

    private drag: Drag | null = null;
    private selectionBox!: SelectionBox;
    private hitboxGizmo!: HitboxGizmo;
    /** Objet dont la hitbox est en cours de réglage (touche B). */
    hitboxEditing: EditorEntity | null = null;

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
        this.selectionBox = new SelectionBox();
        this.hitboxGizmo = new HitboxGizmo();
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
        const upp = this.viewport.unitsPerPixel;
        this.selectionBox?.update(this.selection, this.helpersVisible && !this.hitboxEditing, upp);
        this.hitboxGizmo?.update(this.hitboxEditing, this.helpersVisible, upp);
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
    private setLevel(desc: LevelDesc, selectedIds: string[] = []) {
        this.setPreview(false);
        // les objets vont être recréés : on reprendra le réglage de hitbox sur le nouvel objet
        const editingId = this.hitboxEditing?.id;
        this.hitboxEditing = null;
        this.level?.dispose();
        this.selection = [];
        this.level = new EditorLevel(desc);
        this.applyLayerPreview();
        this.renderSetVariants();
        const level = this.level;
        this.setSelection(selectedIds.map((id) => level.find(id)).filter((e): e is EditorEntity => !!e));
        if (editingId && this.selected?.id === editingId) this.setHitboxEditing(this.selected);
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
        this.setLevel(
            JSON.parse(this.history[index]),
            this.selection.map((e) => e.id),
        );
    }

    private updateTitle() {
        this.renderSets();
        this.ui.setTitle(this.level?.name ?? 'Aucun niveau', this.isDirty);
        this.ui.setHistoryState(this.historyIndex > 0, this.historyIndex < this.history.length - 1);
    }

    /* ---------------------------------------------------------------------- */
    /*  Objets                                                                */
    /* ---------------------------------------------------------------------- */

    /** L'objet sélectionné quand il est seul, sinon null. */
    get selected() {
        return this.selection.length === 1 ? this.selection[0] : null;
    }

    select(entity: EditorEntity | null) {
        this.setSelection(entity ? [entity] : []);
    }

    setSelection(entities: EditorEntity[]) {
        const next = unique(entities);
        // le réglage de hitbox s'arrête dès que l'objet n'est plus seul sélectionné
        if (this.hitboxEditing && !(next.length === 1 && next[0] === this.hitboxEditing)) this.setHitboxEditing(null);
        this.selection.forEach((e) => !next.includes(e) && e.setSelected(false));
        next.forEach((e) => !e.selected && e.setSelected(true));
        this.selection = next;
        this.renderInspector();
        this.renderSets();
    }

    /** L'objet et les autres objets de son groupe. */
    private withGroup(entity: EditorEntity) {
        return entity.group && this.level ? this.level.groupMembers(entity.group) : [entity];
    }

    private renderInspector() {
        this.ui.renderInspector(this.selection);
    }

    private renderSets() {
        this.ui.renderSets(this.level?.ofKind('set') ?? [], this.selection);
    }

    selectAll = () => {
        if (!this.level) return;
        this.setSelection(this.level.entities.filter((e) => !this.setsLocked || e.kind !== 'set'));
    };

    /** Regroupe la sélection (les objets qui étaient dans un autre groupe le quittent). */
    group = () => {
        if (!this.level) return;
        if (this.selection.length < 2) {
            this.ui.setStatus('Sélectionne au moins 2 objets (Cmd/Ctrl+clic ou Maj+glisser) pour les grouper.', 'error');
            return;
        }
        const id = this.level.newGroupId();
        this.selection.forEach((e) => e.setGroup(id));
        this.level.cleanGroups();
        this.renderInspector();
        this.commit();
        this.ui.setStatus(`Groupe de ${this.selection.length} objets créé.`, 'success');
    };

    /** Sort les objets sélectionnés de leur groupe. */
    ungroup = () => {
        if (!this.level || !this.selection.some((e) => e.group)) return;
        this.selection.forEach((e) => e.setGroup(undefined));
        this.level.cleanGroups();
        this.renderInspector();
        this.commit();
        this.ui.setStatus('Objets dégroupés.', 'success');
    };

    /** Déplace / redimensionne toute la sélection depuis l'inspecteur (plusieurs objets). */
    updateSelection = (change: SelectionChange) => {
        const bounds = selectionBounds(this.selection);
        if (!bounds) return;
        this.setPreview(false);
        const center = boundsCenter(bounds);
        if (change.x !== undefined || change.y !== undefined) {
            this.moveSelectionBy((change.x ?? center.x) - center.x, (change.y ?? center.y) - center.y);
        }
        if (change.scaleFactor !== undefined && change.scaleFactor > 0) {
            this.selection.forEach((e) => e.scaleFrom(e.snapshot(), center, change.scaleFactor!));
        }
        if (change.bloomIntensity !== undefined) {
            this.selection.forEach((e) => e.setBloomIntensity(change.bloomIntensity!));
        }
        this.renderInspector();
        this.commit();
    };

    private moveSelectionBy(dx: number, dy: number) {
        const r = (v: number) => Math.round(v * 1000) / 1000;
        this.selection.forEach((e) => e.setPosition(r(e.data.position.x + dx), r(e.data.position.y + dy)));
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
            // rejoint le groupe des décors (celui du dernier décor s'il en a un)
            group: last ? (last.group ?? SETS_GROUP) : SETS_GROUP,
        });
        if (last && !last.group) last.setGroup(SETS_GROUP);
        this.level.cleanGroups();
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

    /** Active / arrête le réglage de la hitbox de l'objet sélectionné (touche B). */
    toggleHitboxEdit = () => {
        const entity = this.selected;
        if (this.hitboxEditing) return this.setHitboxEditing(null);
        if (!entity || !hasCollision(entity.kind)) {
            this.ui.setStatus('Sélectionne une plateforme, une orbe ou la porte de sortie pour régler sa hitbox.', 'error');
            return;
        }
        if (!this.helpersVisible) this.toggleHelpers();
        this.setHitboxEditing(entity);
    };

    private setHitboxEditing(entity: EditorEntity | null) {
        if (this.hitboxEditing) {
            this.hitboxEditing.editingHitbox = false;
            this.hitboxEditing.refresh();
        }
        this.hitboxEditing = entity;
        if (entity) {
            entity.editingHitbox = true;
            entity.refresh();
            this.setPreview(false);
        }
        this.renderInspector();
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
        if (change.hitbox !== undefined) entity.setHitbox(change.hitbox ?? undefined);
        if (change.color !== undefined) {
            entity.setColor(change.color);
            this.applyLayerPreview();
        }
        this.renderInspector();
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
        this.renderInspector();
        this.commit();
    };

    /**
     * Duplique la sélection (sauf les portes). Un groupe copié en entier devient un nouveau groupe ;
     * un objet copié seul reste dans le groupe de l'original (ex. un décor reste avec les décors).
     */
    duplicate = () => {
        const level = this.level;
        const sources = this.selection.filter((e) => !isDoor(e.kind));
        if (!level || !sources.length) return;
        const groups = new Map<string, string>();
        const copies = sources.map((source) => {
            const { group } = source;
            const whole = !!group && level.groupMembers(group).every((m) => sources.includes(m));
            if (group && !groups.has(group)) groups.set(group, whole ? level.newGroupId() : group);
            return level.add(source.kind, {
                ...source.data,
                id: level.newId(source.kind),
                position: { x: source.data.position.x + GRID_STEP * 2, y: source.data.position.y },
                group: group && groups.get(group),
            });
        });
        level.cleanGroups();
        this.applyLayerPreview();
        this.setSelection(copies);
        this.commit();
    };

    remove = () => {
        if (!this.level || !this.selection.length) return;
        const removable = this.selection.filter((e) => !isDoor(e.kind));
        if (removable.length < this.selection.length) {
            this.ui.setStatus('Les portes ne peuvent pas être supprimées : déplace-les.', 'error');
        }
        if (!removable.length) return;
        this.setSelection(this.selection.filter((e) => !removable.includes(e)));
        removable.forEach((e) => this.level!.remove(e));
        this.level.cleanGroups();
        this.renderInspector();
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
        const single = this.selected;
        const handle = single?.pickHandle(p) ?? -1;
        if (single && handle !== -1) {
            const { x, y } = single.data.movement!.path[handle];
            const origin = single.data.position;
            const offset = { x: p.x - (origin.x + x), y: p.y - (origin.y + y) };
            this.drag = { mode: 'path', entity: single, offset, moved: false, handle };
            return;
        }

        // Réglage de la hitbox : coins, puis intérieur de la zone
        const editing = this.hitboxEditing;
        if (editing) {
            const box = editing.hitboxBounds();
            const corners = HitboxGizmo.corners(box);
            const corner = this.hitboxGizmo.pickCorner(p);
            const inside = p.x >= box.minX && p.x <= box.maxX && p.y >= box.minY && p.y <= box.maxY;
            if (corner !== -1 || inside) {
                const center = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
                this.drag = {
                    mode: 'hitbox',
                    entity: editing,
                    corner,
                    anchor: corner === -1 ? center : corners[(corner + 2) % 4],
                    offset: { x: p.x - center.x, y: p.y - center.y },
                    moved: false,
                };
                return;
            }
        }

        // Poignée de redimensionnement de la sélection
        const bounds = selectionBounds(this.selection);
        if (bounds && this.selectionBox.hitHandle(p)) {
            const center = boundsCenter(bounds);
            this.drag = {
                mode: 'scale',
                center,
                startDistance: Math.max(Math.hypot(p.x - center.x, p.y - center.y), 1e-3),
                starts: new Map(this.selection.map((s) => [s, s.snapshot()])),
                moved: false,
            };
            return;
        }

        const toggle = e.metaKey || e.ctrlKey;
        const hit = this.level.pick(p, this.selection, this.setsLocked);
        if (!hit) {
            if (e.shiftKey) {
                // rectangle de sélection, ajouté à la sélection courante
                this.drag = { mode: 'marquee', start: p, base: [...this.selection] };
                return;
            }
            if (!toggle) this.select(null);
            this.viewport.startPan(e);
            return;
        }

        // Alt : un seul objet, même s'il fait partie d'un groupe
        const picked = e.altKey ? [hit] : this.withGroup(hit);
        const alreadySelected = picked.every((o) => this.selection.includes(o));
        if (toggle) {
            this.setSelection(
                alreadySelected ? this.selection.filter((o) => !picked.includes(o)) : [...this.selection, ...picked],
            );
            return;
        }
        let reduceTo: EditorEntity[] | null = null;
        if (!alreadySelected) this.setSelection(picked);
        else if (this.selection.length > picked.length) reduceTo = picked;

        const { x, y } = hit.data.position;
        this.drag = {
            mode: 'move',
            anchor: hit,
            offset: { x: p.x - x, y: p.y - y },
            starts: new Map(this.selection.map((s) => [s, { ...s.data.position }])),
            moved: false,
            reduceTo,
        };
    };

    private onPointerMove = (e: PointerEvent) => {
        if (this.viewport.movePan(e)) return;
        const drag = this.drag;
        if (!drag) return;
        const p = this.viewport.screenToWorld(e.clientX, e.clientY);

        if (drag.mode === 'hitbox') {
            const step = e.shiftKey ? 0.001 : HITBOX_SNAP;
            const s = (v: number) => Math.round(v / step) * step;
            const box = drag.entity.hitboxBounds();
            let cx: number, cy: number, w: number, h: number;
            if (drag.corner === -1) {
                cx = s(p.x - drag.offset.x);
                cy = s(p.y - drag.offset.y);
                w = box.maxX - box.minX;
                h = box.maxY - box.minY;
            } else {
                // le coin opposé reste en place
                const x = s(p.x);
                const y = s(p.y);
                w = Math.max(Math.abs(x - drag.anchor.x), HITBOX_MIN);
                h = Math.max(Math.abs(y - drag.anchor.y), HITBOX_MIN);
                cx = drag.anchor.x + (Math.sign(x - drag.anchor.x) || 1) * (w / 2);
                cy = drag.anchor.y + (Math.sign(y - drag.anchor.y) || 1) * (h / 2);
            }
            const t = drag.entity.sprite.getTransform();
            drag.entity.setHitbox({ x: (cx - t.x) / t.w, y: (cy - t.y) / t.h, w: w / t.w, h: h / t.h });
            drag.moved = true;
            this.renderInspector();
            return;
        }

        if (drag.mode === 'marquee') {
            const rect = boundsFromPoints(drag.start, p);
            this.selectionBox.setMarquee(rect);
            const hits = this.level!.entities.filter(
                (o) => (!this.setsLocked || o.kind !== 'set') && boundsIntersect(rect, o.bounds()),
            );
            this.setSelection([...drag.base, ...hits.flatMap((o) => this.withGroup(o))]);
            return;
        }

        if (drag.mode === 'scale') {
            let factor = Math.hypot(p.x - drag.center.x, p.y - drag.center.y) / drag.startDistance;
            // magnétisme : pas de 5 %, Maj = libre
            if (!e.shiftKey) factor = Math.round(factor * 20) / 20;
            factor = Math.max(factor, 0.05);
            drag.starts.forEach((from, o) => o.scaleFrom(from, drag.center, factor));
            drag.moved = true;
            this.renderInspector();
            return;
        }

        const snapped = (v: number) => (e.shiftKey ? v : snap(v));
        const x = snapped(p.x - drag.offset.x);
        const y = snapped(p.y - drag.offset.y);

        if (drag.mode === 'path') {
            // le point est stocké relativement au départ de la plateforme
            const { entity, handle } = drag;
            const { position } = entity.data;
            const offset = { x: x - position.x, y: y - position.y };
            const current = entity.data.movement!.path[handle];
            if (offset.x === current.x && offset.y === current.y) return;
            entity.setPathPoint(handle, offset);
        } else {
            // l'objet attrapé suit la grille, les autres gardent leur écart avec lui
            const start = drag.starts.get(drag.anchor)!;
            const dx = x - start.x;
            const dy = y - start.y;
            const { position } = drag.anchor.data;
            if (x === position.x && y === position.y) return;
            drag.starts.forEach((from, o) => o.setPosition(from.x + dx, from.y + dy));
        }
        drag.moved = true;
        this.renderInspector();
    };

    private onPointerUp = () => {
        this.viewport.endPan();
        const drag = this.drag;
        this.drag = null;
        if (!drag) return;
        if (drag.mode === 'marquee') {
            this.selectionBox.setMarquee(null);
            return;
        }
        if (drag.moved) this.commit();
        else if (drag.mode === 'move' && drag.reduceTo) this.setSelection(drag.reduceTo);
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
        } else if (mod && key === 'g') {
            e.preventDefault();
            e.shiftKey ? this.ungroup() : this.group();
        } else if (mod && key === 'a') {
            e.preventDefault();
            this.selectAll();
        } else if (key === 'delete' || key === 'backspace') {
            e.preventDefault();
            this.remove();
        } else if (key === 'b' && !mod) {
            this.toggleHitboxEdit();
        } else if (key === 'h' && !mod) {
            this.toggleHelpers();
        } else if (key === 'p' && !mod) {
            this.togglePreview();
        } else if (key === 'escape') {
            if (this.hitboxEditing) this.setHitboxEditing(null);
            else this.select(null);
        } else if (key.startsWith('arrow') && this.selection.length) {
            e.preventDefault();
            const step = e.shiftKey ? 1 : GRID_STEP;
            const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
            const dy = key === 'arrowdown' ? -step : key === 'arrowup' ? step : 0;
            this.setPreview(false);
            this.moveSelectionBy(dx, dy);
            this.renderInspector();
            this.commit();
        }
    };
}

