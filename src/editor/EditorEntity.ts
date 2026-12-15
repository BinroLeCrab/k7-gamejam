import * as THREE from 'three/webgpu';
import Sprite from '../game/objects/Sprite';
import { webgl } from '../../main';
import type { K7Color } from '../constant/K7';
import { DEFAULT_SCALE, DoorDesc, OrbeDesc, PlatformDesc, Vec2 } from '../game/levels/types';

export type EntityKind = 'platform' | 'orbe' | 'entry' | 'exit';

export const KIND_LABELS: Record<EntityKind, string> = {
    platform: 'Plateforme',
    orbe: 'Orbe',
    entry: "Porte d'entrée",
    exit: 'Porte de sortie',
};

/** Les portes n'ont pas de couleur et ne peuvent pas être supprimées. */
export const isDoor = (kind: EntityKind) => kind === 'entry' || kind === 'exit';

/** Données éditables d'un objet du niveau (union des champs de PlatformDesc, OrbeDesc et DoorDesc). */
export interface EntityData {
    id: string;
    spriteName: string;
    atlasName: string;
    position: Vec2;
    scale: number;
    color: K7Color;
}

const OUTLINE_COLORS: Record<string, number> = {
    red: 0xff4d4d,
    green: 0x4dff6a,
    blue: 0x4d8bff,
    all: 0x888888,
    entry: 0x00e5ff,
    exit: 0xff4dff,
    selected: 0xffd400,
};

/** Profondeur par type : les orbes passent devant les portes, devant les plateformes. */
const KIND_Z: Record<EntityKind, number> = { platform: 0, entry: 0.01, exit: 0.01, orbe: 0.02 };

export function generateId(kind: EntityKind) {
    return `${kind}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Un objet du niveau dans l'éditeur : le Sprite du jeu (toujours visible)
 * plus un contour coloré selon sa couleur K7 ou son type de porte.
 */
export default class EditorEntity {
    kind: EntityKind;
    data: EntityData;
    sprite: Sprite;
    outline: THREE.LineSegments;
    selected = false;

    constructor(kind: EntityKind, data: EntityData) {
        this.kind = kind;
        this.data = { ...data, position: { ...data.position } };
        this.sprite = new Sprite({ ...this.data, color: isDoor(kind) ? 'all' : data.color, alwaysVisible: true });
        this.sprite.mesh.position.z = KIND_Z[kind];

        // Contour d'un carré unité, mis à l'échelle de l'objet (LineSegments : supporté par WebGPU)
        const corners = [
            [-0.5, -0.5],
            [0.5, -0.5],
            [0.5, 0.5],
            [-0.5, 0.5],
        ];
        const points = corners.flatMap(([x, y], i) => {
            const [nx, ny] = corners[(i + 1) % 4];
            return [new THREE.Vector3(x, y, 0), new THREE.Vector3(nx, ny, 0)];
        });
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        this.outline = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ transparent: true, depthTest: false }));
        webgl.scene.add(this.outline);
        this.updateOutline();
    }

    get id() {
        return this.data.id;
    }

    setPosition(x: number, y: number) {
        this.data.position = { x, y };
        this.sprite.setPosition(x, y);
        this.updateOutline();
    }

    setScale(scale: number) {
        this.data.scale = scale;
        this.sprite.setScale(scale);
        this.updateOutline();
    }

    setFrame(atlasName: string, spriteName: string) {
        this.data.atlasName = atlasName;
        this.data.spriteName = spriteName;
        this.sprite.setFrame(atlasName, spriteName);
        this.updateOutline();
    }

    setColor(color: K7Color) {
        if (isDoor(this.kind)) return;
        this.data.color = color;
        this.sprite.color = color;
        this.updateOutline();
    }

    setSelected(selected: boolean) {
        this.selected = selected;
        this.updateOutline();
    }

    /** Atténue l'objet quand l'aperçu d'un calque K7 ne le concerne pas. */
    setDimmed(dimmed: boolean) {
        (this.sprite.mesh.material as THREE.Material).opacity = dimmed ? 0.15 : 1;
        (this.outline.material as THREE.Material).opacity = dimmed ? 0.2 : 1;
    }

    contains(p: Vec2) {
        const t = this.sprite.getTransform();
        return Math.abs(p.x - t.x) <= t.w / 2 && Math.abs(p.y - t.y) <= t.h / 2;
    }

    private updateOutline() {
        const t = this.sprite.getTransform();
        this.outline.position.set(t.x, t.y, KIND_Z[this.kind] + 0.005);
        // légèrement plus grand que le sprite, sinon le trait est masqué par ses bords
        const pad = this.selected ? 0.06 : 0.03;
        this.outline.scale.set(t.w + pad, t.h + pad, 1);
        const key = this.selected ? 'selected' : isDoor(this.kind) ? this.kind : this.data.color;
        (this.outline.material as THREE.LineBasicMaterial).color.setHex(OUTLINE_COLORS[key]);
        // le contour sélectionné passe devant tout
        this.outline.renderOrder = this.selected ? 10 : 1;
    }

    toDesc(): PlatformDesc | OrbeDesc | DoorDesc {
        const { id, spriteName, atlasName, position, scale, color } = this.data;
        const base = { id, spriteName, atlasName, position: { ...position }, scale: scale ?? DEFAULT_SCALE };
        return isDoor(this.kind) ? base : { ...base, color };
    }

    dispose() {
        this.sprite.dispose();
        webgl.scene.remove(this.outline);
        this.outline.geometry.dispose();
        (this.outline.material as THREE.Material).dispose();
    }
}
