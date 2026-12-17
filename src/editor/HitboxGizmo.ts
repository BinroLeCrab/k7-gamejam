import * as THREE from 'three/webgpu';
import { webgl } from '../../main';
import type { Vec2 } from '../game/levels/types';
import EditorEntity, { HITBOX_COLOR } from './EditorEntity';

/** Taille des poignées à l'écran, quel que soit le zoom. */
const HANDLE_PX = 10;
const Z = 0.045;

/**
 * Poignées de réglage de la hitbox d'un objet : un carré à chaque coin.
 * Glisser un coin redimensionne (le coin opposé reste en place), glisser l'intérieur déplace la zone.
 */
export default class HitboxGizmo {
    private handles: THREE.Mesh[] = [];
    private size = 0;

    constructor() {
        const material = new THREE.MeshBasicMaterial({ color: HITBOX_COLOR, depthTest: false, transparent: true });
        for (let i = 0; i < 4; i++) {
            const handle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
            handle.renderOrder = 14;
            handle.visible = false;
            webgl.scene.add(handle);
            this.handles.push(handle);
        }
    }

    /** Coins dans l'ordre : bas gauche, bas droite, haut droite, haut gauche. */
    static corners(b: { minX: number; minY: number; maxX: number; maxY: number }): Vec2[] {
        return [
            { x: b.minX, y: b.minY },
            { x: b.maxX, y: b.minY },
            { x: b.maxX, y: b.maxY },
            { x: b.minX, y: b.maxY },
        ];
    }

    /** Appelé à chaque image : suit l'objet (aperçu animé) et garde la taille des poignées à l'écran. */
    update(entity: EditorEntity | null, visible: boolean, unitsPerPixel: number) {
        const show = !!entity && visible;
        this.handles.forEach((h) => (h.visible = show));
        if (!show) return;
        this.size = HANDLE_PX * unitsPerPixel;
        HitboxGizmo.corners(entity.hitboxBounds()).forEach((c, i) => {
            this.handles[i].position.set(c.x, c.y, Z);
            this.handles[i].scale.set(this.size, this.size, 1);
        });
    }

    /** Index du coin sous `p`, ou -1. */
    pickCorner(p: Vec2) {
        const r = this.size * 0.75;
        return this.handles.findIndex(
            (h) => h.visible && Math.abs(p.x - h.position.x) <= r && Math.abs(p.y - h.position.y) <= r,
        );
    }
}
