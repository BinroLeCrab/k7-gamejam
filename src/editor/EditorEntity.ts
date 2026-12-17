import * as THREE from 'three/webgpu';
import Sprite from '../game/objects/Sprite';
import Set from '../game/objects/Set';
import { webgl } from '../../main';
import type { K7Color } from '../constant/K7';
import {
    BLOOM_INTENSITY_MAX,
    DEFAULT_BLOOM_INTENSITY,
    DEFAULT_SET_BLOOM_INTENSITY,
    DEFAULT_MOVEMENT,
    DEFAULT_SCALE,
    DEFAULT_SET_Z,
    SET_Z_MAX,
    SET_Z_MIN,
    DoorDesc,
    Hitbox,
    OrbeDesc,
    PlatformDesc,
    PlatformMovement,
    PlatformType,
    SetVariants,
    SpriteDesc,
    Vec2,
} from '../game/levels/types';
import { createRoute, routePoints, sampleRoute } from '../game/objects/movement';

export type EntityKind = 'platform' | 'orbe' | 'entry' | 'exit' | 'set';

export const KIND_LABELS: Record<EntityKind, string> = {
    platform: 'Plateforme',
    orbe: 'Orbe',
    entry: "Porte d'entrée",
    exit: 'Porte de sortie',
    set: 'Décor',
};

/** Les portes n'ont pas de couleur et ne peuvent pas être supprimées. */
export const isDoor = (kind: EntityKind) => kind === 'entry' || kind === 'exit';

/** Objets avec une collision dans le jeu : leur hitbox se règle (la porte d'entrée ne sert qu'au point de départ). */
export const hasCollision = (kind: EntityKind) => kind === 'platform' || kind === 'orbe' || kind === 'exit';

/** Sans couleur K7 : les portes, et les décors (leur aspect suit la table de variantes du niveau). */
export const isColorless = (kind: EntityKind) => isDoor(kind) || kind === 'set';

/** Données éditables d'un objet du niveau (union des champs de PlatformDesc, OrbeDesc et DoorDesc). */
export interface EntityData {
    id: string;
    spriteName: string;
    atlasName: string;
    position: Vec2;
    scale: number;
    color: K7Color;
    /** Plateformes uniquement. */
    type?: PlatformType;
    /** Plateformes uniquement : conservé même en statique pour pouvoir rebasculer sans perdre le trajet. */
    movement?: PlatformMovement;
    /** Décors uniquement : profondeur (coordonnée z). */
    zIndex?: number;
    /** Part envoyée au bloom ; absent = valeur par défaut du type (voir defaultBloomIntensity). */
    bloomIntensity?: number;
    /** Zone de collision relative au sprite (voir SpriteDesc.hitbox) ; absente : tout le sprite. */
    hitbox?: Hitbox;
    /** Groupe de l'objet : les objets d'un même groupe se sélectionnent, se déplacent et se redimensionnent ensemble. */
    group?: string;
}

/** État d'un objet au début d'une transformation de groupe (redimensionnement). */
export interface EntitySnapshot {
    position: Vec2;
    scale: number;
    path?: Vec2[];
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** Bloom par défaut : aucun pour un décor, plein pour les autres objets (comme dans le jeu). */
export const defaultBloomIntensity = (kind: EntityKind) =>
    kind === 'set' ? DEFAULT_SET_BLOOM_INTENSITY : DEFAULT_BLOOM_INTENSITY;

const OUTLINE_COLORS: Record<string, number> = {
    purple: 0xff4d4d,
    yellow: 0x4dff6a,
    blue: 0x4d8bff,
    all: 0x888888,
    entry: 0x00e5ff,
    exit: 0xff4dff,
    set: 0x9b6bff,
    selected: 0xffd400,
};
const PATH_COLOR = 0xff9f1c;
export const HITBOX_COLOR = 0xff3b6b;
const HANDLE_SIZE = 0.2;

/** Profondeur par type : les orbes passent devant les portes, devant les plateformes. */
const KIND_Z: Record<EntityKind, number> = {
    set: DEFAULT_SET_Z, // remplacé par le zIndex du décor
    platform: 0,
    entry: 0.01,
    exit: 0.01,
    orbe: 0.02,
};

export function generateId(kind: EntityKind) {
    return `${kind}-${Math.random().toString(36).slice(2, 8)}`;
}

export const cloneMovement = (m: PlatformMovement): PlatformMovement => ({
    ...m,
    path: m.path.map((p) => ({ ...p })),
});

/** Les 4 côtés d'un rectangle centré, en paires de points pour LineSegments. */
export function rectSegments(cx: number, cy: number, w: number, h: number, z: number) {
    const c = [
        [cx - w / 2, cy - h / 2],
        [cx + w / 2, cy - h / 2],
        [cx + w / 2, cy + h / 2],
        [cx - w / 2, cy + h / 2],
    ];
    return c.flatMap(([x, y], i) => {
        const [nx, ny] = c[(i + 1) % 4];
        return [new THREE.Vector3(x, y, z), new THREE.Vector3(nx, ny, z)];
    });
}

/**
 * Un objet du niveau dans l'éditeur : le Sprite du jeu (toujours visible),
 * un contour coloré selon sa couleur K7 ou son type de porte et, pour une plateforme mobile,
 * son trajet (ligne, fantômes aux points d'arrêt, poignées quand elle est sélectionnée).
 */
export default class EditorEntity {
    /** Contours, trajets et poignées affichés (bouton « Repères » de la barre d'outils). */
    static helpersVisible = true;

    kind: EntityKind;
    data: EntityData;
    sprite: Sprite;
    outline: THREE.LineSegments;
    /** Zone de collision : affichée quand elle diffère du sprite, ou pendant son réglage. */
    hitboxOutline: THREE.LineSegments;
    selected = false;
    /** Hitbox en cours de réglage (poignées affichées par HitboxGizmo). */
    editingHitbox = false;

    private pathLines: THREE.LineSegments | null = null;
    private handles: THREE.Mesh[] = [];
    private previewing = false;
    private dimmed = false;

    constructor(kind: EntityKind, data: EntityData, variants?: SetVariants) {
        this.kind = kind;
        this.data = {
            ...data,
            position: { ...data.position },
            movement: data.movement ? cloneMovement(data.movement) : undefined,
            hitbox: data.hitbox ? { ...data.hitbox } : undefined,
        };
        if (kind === 'platform') this.data.type ??= 'static';
        if (kind === 'set') this.data.zIndex ??= DEFAULT_SET_Z;
        const options = { ...this.data, color: isColorless(kind) ? ('all' as const) : data.color, alwaysVisible: true };
        this.sprite = kind === 'set' ? new Set(options, variants) : new Sprite(options);
        this.sprite.init();
        this.sprite.mesh.position.z = this.z;

        // Contour d'un carré unité, mis à l'échelle de l'objet (LineSegments : supporté par WebGPU)
        const geometry = new THREE.BufferGeometry().setFromPoints(rectSegments(0, 0, 1, 1, 0));
        this.outline = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ transparent: true, depthTest: false }));
        webgl.scene.add(this.outline);
        this.hitboxOutline = new THREE.LineSegments(
            geometry.clone(),
            new THREE.LineBasicMaterial({ color: HITBOX_COLOR, transparent: true, depthTest: false }),
        );
        this.hitboxOutline.renderOrder = 9;
        webgl.scene.add(this.hitboxOutline);
        this.refresh();
    }

    get id() {
        return this.data.id;
    }

    /** Profondeur de rendu : le zIndex pour un décor, une valeur fixe par type sinon. */
    get z() {
        return this.kind === 'set' ? (this.data.zIndex ?? DEFAULT_SET_Z) : KIND_Z[this.kind];
    }

    get group() {
        return this.data.group;
    }

    setGroup(group: string | undefined) {
        this.data.group = group;
    }

    /** Rectangle occupé par le sprite, en unités monde. */
    bounds() {
        const t = this.sprite.getTransform();
        return { minX: t.x - t.w / 2, minY: t.y - t.h / 2, maxX: t.x + t.w / 2, maxY: t.y + t.h / 2 };
    }

    snapshot(): EntitySnapshot {
        return {
            position: { ...this.data.position },
            scale: this.data.scale,
            path: this.data.movement?.path.map((p) => ({ ...p })),
        };
    }

    /**
     * Redimensionne depuis l'état `from` autour de `center` (facteur `factor`) :
     * la position s'éloigne ou se rapproche du centre, l'échelle et le trajet suivent.
     */
    scaleFrom(from: EntitySnapshot, center: Vec2, factor: number) {
        this.data.position = {
            x: round3(center.x + (from.position.x - center.x) * factor),
            y: round3(center.y + (from.position.y - center.y) * factor),
        };
        this.data.scale = Math.max(0.01, round3(from.scale * factor));
        if (from.path && this.data.movement) {
            this.data.movement.path = from.path.map((p) => ({ x: round3(p.x * factor), y: round3(p.y * factor) }));
        }
        this.sprite.setScale(this.data.scale);
        this.sprite.setPosition(this.data.position.x, this.data.position.y);
        this.refresh();
    }

    get isMoving() {
        return this.kind === 'platform' && this.data.type === 'moving' && !!this.data.movement;
    }

    setPosition(x: number, y: number) {
        this.data.position = { x, y };
        this.sprite.setPosition(x, y);
        this.refresh();
    }

    setScale(scale: number) {
        this.data.scale = scale;
        this.sprite.setScale(scale);
        this.refresh();
    }

    setFrame(atlasName: string, spriteName: string) {
        this.data.atlasName = atlasName;
        this.data.spriteName = spriteName;
        this.sprite.setFrame(atlasName, spriteName);
        this.refresh();
    }

    setColor(color: K7Color) {
        if (isColorless(this.kind)) return;
        this.data.color = color;
        this.sprite.color = color;
        this.refresh();
    }

    /** Aperçu d'un calque : un décor affiche la variante de ce calque (les autres objets sont atténués à part). */
    previewLayer(layer: K7Color, animate = true) {
        if (this.sprite instanceof Set) this.sprite.previewLayer(layer, animate);
    }

    setVariants(variants: SetVariants | undefined, layer: K7Color) {
        if (this.sprite instanceof Set) this.sprite.setVariants(variants, layer);
    }

    get bloomIntensity() {
        return this.data.bloomIntensity ?? defaultBloomIntensity(this.kind);
    }

    /** Bloom de l'objet, visible tout de suite dans l'éditeur. La valeur par défaut du type n'est pas enregistrée. */
    setBloomIntensity(value: number) {
        const v = THREE.MathUtils.clamp(value, 0, BLOOM_INTENSITY_MAX);
        this.data.bloomIntensity = v === defaultBloomIntensity(this.kind) ? undefined : v;
        this.sprite.bloomIntensity.value = v;
    }

    /**
     * Règle la zone de collision (fractions de la taille du sprite). undefined, ou la taille du sprite : pas de hitbox enregistrée.
     */
    setHitbox(hitbox: Hitbox | undefined) {
        if (!hasCollision(this.kind)) return;
        const r = (v: number) => Math.round(v * 1000) / 1000;
        let h = hitbox && { x: r(hitbox.x), y: r(hitbox.y), w: Math.max(0.01, r(hitbox.w)), h: Math.max(0.01, r(hitbox.h)) };
        if (h && h.x === 0 && h.y === 0 && h.w === 1 && h.h === 1) h = undefined;
        this.data.hitbox = h;
        this.sprite.hitbox = h && { ...h };
        this.refresh();
    }

    /** Zone de collision en unités monde. */
    hitboxBounds() {
        const t = this.sprite.getHitbox();
        return { minX: t.x - t.w / 2, minY: t.y - t.h / 2, maxX: t.x + t.w / 2, maxY: t.y + t.h / 2 };
    }

    setZIndex(zIndex: number) {
        if (this.kind !== 'set') return;
        // au-delà de SET_Z_MAX le décor passerait derrière la caméra
        const z = THREE.MathUtils.clamp(zIndex, SET_Z_MIN, SET_Z_MAX);
        this.data.zIndex = z;
        this.sprite.mesh.position.z = z;
        this.refresh();
    }

    setPlatformType(type: PlatformType) {
        if (this.kind !== 'platform') return;
        this.data.type = type;
        if (type === 'moving' && !this.data.movement) this.data.movement = cloneMovement(DEFAULT_MOVEMENT);
        this.refresh();
    }

    setMovement(change: Partial<PlatformMovement>) {
        if (!this.data.movement) return;
        this.data.movement = cloneMovement({ ...this.data.movement, ...change });
        this.refresh();
    }

    /** Déplace un point du trajet (coordonnées relatives au départ). */
    setPathPoint(index: number, offset: Vec2) {
        const path = this.data.movement?.path;
        if (!path?.[index]) return;
        path[index] = { ...offset };
        this.refresh();
    }

    setSelected(selected: boolean) {
        this.selected = selected;
        this.refresh();
    }

    /** Atténue l'objet quand l'aperçu d'un calque K7 ne le concerne pas. */
    setDimmed(dimmed: boolean) {
        this.dimmed = dimmed;
        (this.sprite.mesh.material as THREE.Material).opacity = dimmed ? 0.15 : 1;
        this.updateOutline();
    }

    /** Aperçu animé : place la plateforme à sa position au temps `time`, ou la remet au départ (null). */
    preview(time: number | null) {
        if (time === null || !this.isMoving) {
            if (!this.previewing) return;
            this.previewing = false;
            this.sprite.setPosition(this.data.position.x, this.data.position.y);
            this.refresh();
            return;
        }
        this.previewing = true;
        const movement = this.data.movement!;
        const p = sampleRoute(createRoute(this.data.position, movement), movement, time);
        this.sprite.setPosition(p.x, p.y);
        this.updateOutline();
    }

    contains(p: Vec2) {
        const t = this.sprite.getTransform();
        return Math.abs(p.x - t.x) <= t.w / 2 && Math.abs(p.y - t.y) <= t.h / 2;
    }

    /** Index du point de trajet dont la poignée est sous `p` (plateforme mobile sélectionnée uniquement). */
    pickHandle(p: Vec2): number {
        if (!this.selected || !this.isMoving) return -1;
        const points = routePoints(this.data.position, this.data.movement!).slice(1);
        for (let i = points.length - 1; i >= 0; i--) {
            if (Math.abs(p.x - points[i].x) <= HANDLE_SIZE / 2 && Math.abs(p.y - points[i].y) <= HANDLE_SIZE / 2) {
                return i;
            }
        }
        return -1;
    }

    refresh() {
        this.updateOutline();
        this.updatePath();
    }

    private updateHitboxOutline() {
        const hb = this.sprite.getHitbox();
        this.hitboxOutline.visible =
            EditorEntity.helpersVisible && hasCollision(this.kind) && (!!this.data.hitbox || this.editingHitbox);
        this.hitboxOutline.position.set(hb.x, hb.y, this.z + 0.006);
        this.hitboxOutline.scale.set(hb.w, hb.h, 1);
        (this.hitboxOutline.material as THREE.Material).opacity = this.dimmed ? 0.2 : this.editingHitbox ? 1 : 0.7;
    }

    private updateOutline() {
        this.updateHitboxOutline();
        const t = this.sprite.getTransform();
        this.outline.visible = EditorEntity.helpersVisible;
        this.outline.position.set(t.x, t.y, this.z + 0.005);
        // légèrement plus grand que le sprite, sinon le trait est masqué par ses bords
        const pad = this.selected ? 0.06 : 0.03;
        this.outline.scale.set(t.w + pad, t.h + pad, 1);
        const key = this.selected ? 'selected' : this.kind === 'set' || isColorless(this.kind) ? this.kind : this.data.color;
        (this.outline.material as THREE.LineBasicMaterial).color.setHex(OUTLINE_COLORS[key]);
        // le contour sélectionné passe devant tout ; celui du fond reste discret
        this.outline.renderOrder = this.selected ? 10 : 1;
        const opacity = this.dimmed ? 0.2 : this.kind === 'set' && !this.selected ? 0.4 : 1;
        (this.outline.material as THREE.Material).opacity = opacity;
    }

    /** Ligne du trajet + fantômes de la plateforme à chaque point + poignées si sélectionnée. */
    private updatePath() {
        this.disposePath();
        if (!this.isMoving || !EditorEntity.helpersVisible) return;

        const movement = this.data.movement!;
        const points = routePoints(this.data.position, movement);
        const { w, h } = this.sprite.getTransform();
        const z = 0.03;
        const segments: THREE.Vector3[] = [];
        const chain = movement.mode === 'loop' ? [...points, points[0]] : points;
        for (let i = 0; i < chain.length - 1; i++) {
            segments.push(new THREE.Vector3(chain[i].x, chain[i].y, z), new THREE.Vector3(chain[i + 1].x, chain[i + 1].y, z));
        }
        points.slice(1).forEach((p) => segments.push(...rectSegments(p.x, p.y, w, h, z)));

        const material = new THREE.LineBasicMaterial({
            color: PATH_COLOR,
            transparent: true,
            opacity: this.selected ? 0.9 : 0.35,
            depthTest: false,
        });
        this.pathLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segments), material);
        this.pathLines.renderOrder = 5;
        webgl.scene.add(this.pathLines);

        if (!this.selected) return;
        points.slice(1).forEach((p) => {
            const handle = new THREE.Mesh(
                new THREE.PlaneGeometry(HANDLE_SIZE, HANDLE_SIZE),
                new THREE.MeshBasicMaterial({ color: PATH_COLOR, depthTest: false, transparent: true }),
            );
            handle.position.set(p.x, p.y, z + 0.01);
            handle.renderOrder = 11;
            webgl.scene.add(handle);
            this.handles.push(handle);
        });
    }

    private disposePath() {
        if (this.pathLines) {
            webgl.scene.remove(this.pathLines);
            this.pathLines.geometry.dispose();
            (this.pathLines.material as THREE.Material).dispose();
            this.pathLines = null;
        }
        this.handles.forEach((h) => {
            webgl.scene.remove(h);
            h.geometry.dispose();
            (h.material as THREE.Material).dispose();
        });
        this.handles = [];
    }

    toDesc(): PlatformDesc | OrbeDesc | DoorDesc | SpriteDesc {
        const { id, spriteName, atlasName, position, scale, color } = this.data;
        const { bloomIntensity, group, hitbox } = this.data;
        const base = {
            id,
            spriteName,
            atlasName,
            position: { ...position },
            scale: scale ?? DEFAULT_SCALE,
            ...(bloomIntensity !== undefined && { bloomIntensity }),
            ...(hitbox && { hitbox: { ...hitbox } }),
            ...(group && { group }),
        };
        if (this.kind === 'set') return { ...base, zIndex: this.data.zIndex ?? DEFAULT_SET_Z };
        if (isColorless(this.kind)) return base;
        if (this.kind === 'orbe') return { ...base, color };
        const platform: PlatformDesc = { ...base, color, type: this.data.type ?? 'static' };
        if (this.isMoving) platform.movement = cloneMovement(this.data.movement!);
        return platform;
    }

    dispose() {
        this.sprite.dispose();
        this.disposePath();
        [this.outline, this.hitboxOutline].forEach((line) => {
            webgl.scene.remove(line);
            line.geometry.dispose();
            (line.material as THREE.Material).dispose();
        });
    }
}
