import * as THREE from 'three/webgpu';
import { webgl } from '../../main';
import type { Vec2 } from '../game/levels/types';
import type EditorEntity from './EditorEntity';
import { rectSegments } from './EditorEntity';

export interface Bounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}

export const boundsCenter = (b: Bounds): Vec2 => ({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 });

/** Rectangle qui englobe tous les objets, ou null sans objet. */
export function selectionBounds(entities: EditorEntity[]): Bounds | null {
    if (!entities.length) return null;
    return entities.map((e) => e.bounds()).reduce((a, b) => ({
        minX: Math.min(a.minX, b.minX),
        minY: Math.min(a.minY, b.minY),
        maxX: Math.max(a.maxX, b.maxX),
        maxY: Math.max(a.maxY, b.maxY),
    }));
}

export const boundsIntersect = (a: Bounds, b: Bounds) =>
    a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;

const SELECTION_COLOR = 0xffd400;
const MARQUEE_COLOR = 0x7fd4ff;
const PAD = 0.08;
/** Taille de la poignée à l'écran, quel que soit le zoom. */
const HANDLE_PX = 12;
const Z = 0.04;

/**
 * Repères de la sélection : cadre autour de plusieurs objets, poignée de redimensionnement
 * (coin haut droit) et rectangle de sélection en cours de tracé.
 */
export default class SelectionBox {
    private box: THREE.LineSegments;
    private marquee: THREE.LineSegments;
    private handle: THREE.Mesh;
    private handleSize = 0;

    constructor() {
        const unitRect = () => new THREE.BufferGeometry().setFromPoints(rectSegments(0, 0, 1, 1, 0));
        const line = (color: number) => new THREE.LineBasicMaterial({ color, transparent: true, depthTest: false });
        this.box = new THREE.LineSegments(unitRect(), line(SELECTION_COLOR));
        this.marquee = new THREE.LineSegments(unitRect(), line(MARQUEE_COLOR));
        this.handle = new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.MeshBasicMaterial({ color: SELECTION_COLOR, depthTest: false, transparent: true }),
        );
        this.box.renderOrder = 12;
        this.marquee.renderOrder = 12;
        this.handle.renderOrder = 13;
        [this.box, this.marquee, this.handle].forEach((o) => {
            o.visible = false;
            webgl.scene.add(o);
        });
    }

    /**
     * Cadre (seulement s'il y a plusieurs objets) et poignée de la sélection.
     * Appelé à chaque image : la poignée garde la même taille à l'écran pendant un zoom.
     */
    update(entities: EditorEntity[], visible: boolean, unitsPerPixel: number) {
        const bounds = visible ? selectionBounds(entities) : null;
        this.handle.visible = !!bounds;
        this.box.visible = !!bounds && entities.length > 1;
        if (!bounds) return;
        const w = bounds.maxX - bounds.minX + PAD * 2;
        const h = bounds.maxY - bounds.minY + PAD * 2;
        const c = boundsCenter(bounds);
        this.box.position.set(c.x, c.y, Z);
        this.box.scale.set(w, h, 1);
        this.handleSize = HANDLE_PX * unitsPerPixel;
        this.handle.position.set(bounds.maxX + PAD, bounds.maxY + PAD, Z + 0.001);
        this.handle.scale.set(this.handleSize, this.handleSize, 1);
    }

    hitHandle(p: Vec2) {
        if (!this.handle.visible) return false;
        // zone un peu plus large que le carré dessiné
        const r = this.handleSize * 0.75;
        return Math.abs(p.x - this.handle.position.x) <= r && Math.abs(p.y - this.handle.position.y) <= r;
    }

    /** Rectangle de sélection entre deux points, ou masqué (null). */
    setMarquee(bounds: Bounds | null) {
        this.marquee.visible = !!bounds;
        if (!bounds) return;
        const c = boundsCenter(bounds);
        this.marquee.position.set(c.x, c.y, Z);
        this.marquee.scale.set(Math.max(bounds.maxX - bounds.minX, 1e-4), Math.max(bounds.maxY - bounds.minY, 1e-4), 1);
    }
}

export const boundsFromPoints = (a: Vec2, b: Vec2): Bounds => ({
    minX: Math.min(a.x, b.x),
    minY: Math.min(a.y, b.y),
    maxX: Math.max(a.x, b.x),
    maxY: Math.max(a.y, b.y),
});
