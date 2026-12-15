import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MathUtils } from 'three/webgpu';
import Game from "../Game";
import { webgl } from '../../../main';
import { AABB, overlaps } from '../levels/types';
import * as THREE from 'three/webgpu';
import Orbe from './Orbe';
import MovingPlatform from './MovingPlatform';
import Sprite from './Sprite';
import { EventEmitter } from '../../utils/EventEmitter';

export default class Character extends EventEmitter {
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
    private groundPlatform: MovingPlatform | null = null;

    width = 0.5;
    height = 0.5;
    declare mesh: THREE.Mesh;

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
        webgl.scene.add(this.mesh);
    }

    update() {
        if (!Game.instance!.isPlaying) return;
        // delta en secondes, plafonné pour éviter de traverser les plateformes si un frame est long
        const dt = Math.min(Game.instance!.time.delta / 1000, 1 / 30);
        const previousPositionY = this.mesh.position.y;

        const level = Game.instance!.levelManager.currentLevel;
        const solids: (Sprite | MovingPlatform)[] = level ? level.getPlatforms() : [];
        const collectibles: Orbe[] = level ? level.getOrbes() : [];
        const supportPlatform = this.groundPlatform && solids.includes(this.groundPlatform)
            ? this.groundPlatform
            : null;

        // --- Collectibles ---
        for (const collectible of collectibles) {
            const collectibleTransform = collectible.getTransform();
            if (!overlaps(this.box, collectibleTransform)) continue;
            collectible.collect();
        }

        // --- Axe X ---
        const targetVelocity = this.inputX * this.maxSpeed;
        this.velocityX = MathUtils.damp(this.velocityX, targetVelocity, this.damping, dt);
        if (Math.abs(this.velocityX) < 0.001 && this.inputX === 0) this.velocityX = 0;

        const platformVelocityX = supportPlatform?.direction === 'horizontal' ? supportPlatform.velocityX : 0;
        this.mesh.position.x += (this.velocityX + platformVelocityX) * dt;

        for (const solid of solids) {
            const solidTransform = solid.getTransform();
            if (solid === supportPlatform) continue;
            if (!overlaps(this.box, solidTransform)) continue;
            if (this.velocityX > 0) this.mesh.position.x = solidTransform.x - solidTransform.w / 2 - this.width / 2;
            else if (this.velocityX < 0) this.mesh.position.x = solidTransform.x + solidTransform.w / 2 + this.width / 2;
            this.velocityX = 0;
        }

        // --- Axe Y ---
        // Le saut est testé AVANT de réinitialiser grounded
        if (this.jumpPressed && this.grounded) this.velocityY = this.jumpSpeed;

        this.velocityY -= this.gravity * dt;
        const platformVelocityY = supportPlatform?.direction === 'vertical' ? supportPlatform.velocityY : 0;
        this.mesh.position.y += (this.velocityY + platformVelocityY) * dt;
        this.grounded = false;
        this.groundPlatform = null;

        for (const solid of solids) {
            const solidTransform = solid.getTransform();
            const overlapsX = Math.abs(this.mesh.position.x - solidTransform.x) < (this.width + solidTransform.w) / 2;
            if (!overlapsX) continue;

            const previousPlatformY = solid instanceof MovingPlatform
                ? solid.previousPosition.y
                : solidTransform.y;
            // Compare les déplacements relatifs pour détecter les contacts entre deux frames.
            const platformDeltaY = solidTransform.y - previousPlatformY;
            const characterDeltaY = this.mesh.position.y - previousPositionY;
            const relativeDeltaY = characterDeltaY - platformDeltaY;
            const previousPlayerBottom = previousPositionY - this.height / 2;
            const currentPlayerBottom = this.mesh.position.y - this.height / 2;
            const previousPlatformTop = previousPlatformY + solidTransform.h / 2;
            const currentPlatformTop = solidTransform.y + solidTransform.h / 2;
            const crossedPlatformTop =
                previousPlayerBottom >= previousPlatformTop &&
                currentPlayerBottom <= currentPlatformTop;
            const previousPlayerTop = previousPositionY + this.height / 2;
            const currentPlayerTop = this.mesh.position.y + this.height / 2;
            const previousPlatformBottom = previousPlatformY - solidTransform.h / 2;
            const currentPlatformBottom = solidTransform.y - solidTransform.h / 2;
            const crossedPlatformBottom =
                previousPlayerTop <= previousPlatformBottom &&
                currentPlayerTop >= currentPlatformBottom;
            const overlappingY = Math.abs(this.mesh.position.y - solidTransform.y) < (this.height + solidTransform.h) / 2;

            if (crossedPlatformTop || (overlappingY && relativeDeltaY < 0)) {
                this.mesh.position.y = solidTransform.y + solidTransform.h / 2 + this.height / 2;
                this.grounded = true;
                if (solid instanceof MovingPlatform) this.groundPlatform = solid;
            } else if (crossedPlatformBottom || (overlappingY && relativeDeltaY > 0)) {
                this.mesh.position.y = solidTransform.y - solidTransform.h / 2 - this.height / 2;
            } else if (overlappingY) {
                const penetrationFromTop = currentPlatformTop - currentPlayerBottom;
                const penetrationFromBottom = currentPlayerTop - currentPlatformBottom;
                if (penetrationFromTop <= penetrationFromBottom) {
                    this.mesh.position.y = currentPlatformTop + this.height / 2;
                    this.grounded = true;
                    if (solid instanceof MovingPlatform) this.groundPlatform = solid;
                } else {
                    this.mesh.position.y = currentPlatformBottom - this.height / 2;
                }
            } else {
                continue;
            }

            this.velocityY = 0;
        }
        this.updateExitCollision()
    }

    updateExitCollision() {
        if (!Game.instance!.levelManager.isLevelReady) {
            return;
        }
        const level = Game.instance!.levelManager.currentLevel;
        if (!level) return;

        if (overlaps(this.box, level.getExitDoorTransform())) {
            this.onExitTouched()
        }
    }

    onExitTouched() {
        this.trigger('onExitTouched')
    }

    private get box(): AABB {
        return { x: this.mesh.position.x, y: this.mesh.position.y, w: this.width, h: this.height };
    }

    resetPosition() {
        this.mesh.position.set(0, 0, 0);
        this.velocityX = 0;
        this.velocityY = 0;
        this.groundPlatform = null;
    }

    animateCharacter() { }

    dispose() {
        Game.instance?.playerController.removeCharacter(this);
    }
}