import * as THREE from 'three/webgpu';
import { webgl } from '../../main';
import { Vec2 } from '../game/levels/types';

export const GRID_STEP = 0.25;

export const snap = (v: number, step = GRID_STEP) => Math.round(v / step) * step;

/**
 * Vue de l'éditeur : grille, caméra orthographique (pan / zoom) et conversion écran -> monde.
 * - Molette : zoom autour du curseur
 * - Clic molette, clic droit ou clic gauche sur le vide : déplacer la vue
 */
export default class EditorViewport {
    camera: THREE.OrthographicCamera;
    canvas: HTMLCanvasElement;
    private grids: THREE.Object3D[] = [];
    private panning: { x: number; y: number } | null = null;

    constructor() {
        this.camera = webgl.scene.cameraManager.camera;
        this.canvas = webgl.renderer.domElement;
        this.camera.zoom = 0.6;
        this.camera.position.set(0, 0, 5);
        this.camera.updateProjectionMatrix();
        this.createGrid();

        this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    private createGrid() {
        const minor = new THREE.GridHelper(200, 200 / GRID_STEP, 0x1c1c1c, 0x1c1c1c);
        const major = new THREE.GridHelper(200, 200, 0x333333, 0x333333);
        const axes = new THREE.GridHelper(200, 2, 0x555555, 0x555555);
        [minor, major, axes].forEach((grid, i) => {
            grid.rotation.x = Math.PI / 2;
            grid.position.z = -0.1 + i * 0.01;
            webgl.scene.add(grid);
            this.grids.push(grid);
        });
    }

    setGridVisible(visible: boolean) {
        this.grids.forEach((grid) => (grid.visible = visible));
    }

    /** Position monde sous un point écran (coordonnées client). */
    screenToWorld(clientX: number, clientY: number): Vec2 {
        const rect = this.canvas.getBoundingClientRect();
        const ndc = new THREE.Vector3(
            ((clientX - rect.left) / rect.width) * 2 - 1,
            -((clientY - rect.top) / rect.height) * 2 + 1,
            0,
        );
        this.camera.updateMatrixWorld();
        ndc.unproject(this.camera);
        return { x: ndc.x, y: ndc.y };
    }

    /** Centre de la vue, aligné sur la grille : là où sont posés les nouveaux objets. */
    getCenter(): Vec2 {
        return { x: snap(this.camera.position.x), y: snap(this.camera.position.y) };
    }

    focus(p: Vec2) {
        this.camera.position.set(p.x, p.y, 5);
    }

    /** Taille d'un pixel écran en unités monde (dépend du zoom). */
    get unitsPerPixel() {
        return (this.camera.top - this.camera.bottom) / this.camera.zoom / this.canvas.clientHeight;
    }

    startPan(e: PointerEvent) {
        this.panning = { x: e.clientX, y: e.clientY };
        this.canvas.style.cursor = 'grabbing';
    }

    /** @returns true si l'événement a été consommé par le déplacement de la vue */
    movePan(e: PointerEvent) {
        if (!this.panning) return false;
        const { unitsPerPixel } = this;
        this.camera.position.x -= (e.clientX - this.panning.x) * unitsPerPixel;
        this.camera.position.y += (e.clientY - this.panning.y) * unitsPerPixel;
        this.panning = { x: e.clientX, y: e.clientY };
        return true;
    }

    endPan() {
        if (!this.panning) return false;
        this.panning = null;
        this.canvas.style.cursor = '';
        return true;
    }

    private onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const before = this.screenToWorld(e.clientX, e.clientY);
        const factor = Math.exp(-e.deltaY * 0.0015);
        this.camera.zoom = THREE.MathUtils.clamp(this.camera.zoom * factor, 0.05, 5);
        this.camera.updateProjectionMatrix();
        // garde le point sous le curseur immobile
        const after = this.screenToWorld(e.clientX, e.clientY);
        this.camera.position.x += before.x - after.x;
        this.camera.position.y += before.y - after.y;
    };
}
