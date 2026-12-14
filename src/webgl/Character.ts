import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MathUtils } from 'three/webgpu';
import Game from "../game/Game";
import { webgl } from '../../main';
import { AABB, overlaps } from '../game/levels/types';
import * as THREE from 'three/webgpu';

export default class Character extends Group {
    maxSpeed = 5;
    damping = 10;
    gravity = 10;
    jumpSpeed = 5;

    /**
     * Inputs
     */
    inputX = 0;
    jumpPressed = false;

    velocityX = 0;
    velocityY = 0;
    grounded = false;

    width = 0.5;
    height = 0.5;
    mesh: THREE.Mesh;

    constructor() {
        super();
        this.initMesh();
        Game.instance?.playerController.addCharacter(this);

        const folder = webgl.scene.debugger.addFolder({ title: 'Character' });
        folder.addBinding(this, 'maxSpeed', { min: 1, max: 15, step: 0.1 });
        folder.addBinding(this, 'damping', { min: 1, max: 30, step: 0.5 });
        folder.addBinding(this, 'gravity', { min: 1, max: 30, step: 0.5 });
        folder.addBinding(this, 'jumpSpeed', { min: 1, max: 30, step: 0.5 });
    }

    initMesh() {
        const geometry = new BoxGeometry(0.5, 0.5, 0.5);
        const material = new MeshBasicMaterial({ color: 0xffffff });
        this.mesh = new Mesh(geometry, material);
        this.add(this.mesh);
    }

    update() {
        // delta en secondes, plafonné pour éviter de traverser les plateformes si un frame est long
        const dt = Math.min(Game.instance.time.delta / 1000, 1 / 30);

        const level = Game.instance.levelManager.currentLevel;
        const solids: AABB[] = level ? level.platforms.map((p) => p.getTransform()) : [];

        // --- Axe X ---
        const targetVelocity = this.inputX * this.maxSpeed;
        this.velocityX = MathUtils.damp(this.velocityX, targetVelocity, this.damping, dt);
        if (Math.abs(this.velocityX) < 0.001 && this.inputX === 0) this.velocityX = 0;

        this.position.x += this.velocityX * dt;

        for (const solid of solids) {
            if (!overlaps(this.box, solid)) continue;
            if (this.velocityX > 0) this.position.x = solid.x - solid.w / 2 - this.width / 2;
            else if (this.velocityX < 0) this.position.x = solid.x + solid.w / 2 + this.width / 2;
            this.velocityX = 0;
        }

        // --- Axe Y ---
        // Le saut est testé AVANT de réinitialiser grounded
        if (this.jumpPressed && this.grounded) this.velocityY = this.jumpSpeed;

        this.velocityY -= this.gravity * dt;
        this.position.y += this.velocityY * dt;
        this.grounded = false;

        for (const solid of solids) {
            if (!overlaps(this.box, solid)) continue;
            if (this.velocityY < 0) {
                this.position.y = solid.y + solid.h / 2 + this.height / 2;
                this.grounded = true;
            } else if (this.velocityY > 0) {
                this.position.y = solid.y - solid.h / 2 - this.height / 2;
            }
            this.velocityY = 0;
        }
    }

    private get box(): AABB {
        return { x: this.position.x, y: this.position.y, w: this.width, h: this.height };
    }

    animateCharacter() {}

    updateOverlaps() {
        const level = Game.instance.levelManager.currentLevel;
        if (!level) return;

        let transforms: AABB[];
        level.platforms.forEach((p) => {
            transforms.push(p.getTransform());
        });
        const box = {
            x: this.mesh.position.x,
            y: this.mesh.position.y,
            w: this.width,
            h: this.height,
        };
    }

    dispose() {
        Game.instance?.playerController.removeCharacter(this);
    }
}