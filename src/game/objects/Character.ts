import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MathUtils } from 'three/webgpu';
import Game from "../Game";
import { webgl } from '../../../main';
import { AABB, overlaps } from '../levels/types';
import * as THREE from 'three/webgpu';
import Orbe from './Orbe';
import MovingPlatform from './MovingPlatform';
import Sprite from './Sprite';
import { EventEmitter } from '../../utils/EventEmitter';

/** Tolérance de contact, en unités monde. */
const COLLISION_EPSILON = 1e-4;

/** Position du solide au début de la frame (les plateformes mobiles ont déjà bougé quand le personnage se met à jour). */
function previousSolidPosition(solid: Sprite | MovingPlatform) {
    return solid instanceof MovingPlatform ? solid.previousPosition : solid.getTransform();
}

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
        const previousX = this.mesh.position.x;
        const previousY = this.mesh.position.y;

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

        // Les collisions sont classées d'après la position relative à la frame précédente
        // (le joueur venait-il du côté, du dessus ou du dessous ?), ce qui marche aussi quand
        // c'est la plateforme qui bouge. COLLISION_EPSILON absorbe les erreurs d'arrondi :
        // un joueur posé pile au contact n'est pas considéré comme en collision.

        // --- Axe X ---
        const targetVelocity = this.inputX * this.maxSpeed;
        this.velocityX = MathUtils.damp(this.velocityX, targetVelocity, this.damping, dt);
        if (Math.abs(this.velocityX) < 0.001 && this.inputX === 0) this.velocityX = 0;

        const platformVelocityX = supportPlatform?.velocityX ?? 0;
        this.mesh.position.x += (this.velocityX + platformVelocityX) * dt;

        for (const solid of solids) {
            const t = solid.getTransform();
            const halfW = (this.width + t.w) / 2;
            const halfH = (this.height + t.h) / 2;
            if (!this.penetrates(t, halfW, halfH)) continue;

            // Contact latéral seulement si le joueur était à côté de la plateforme à la frame précédente ;
            // sinon il était au-dessus ou en dessous, et c'est l'axe Y qui résout.
            const prev = previousSolidPosition(solid);
            const previousRelativeX = previousX - prev.x;
            if (Math.abs(previousRelativeX) < halfW - COLLISION_EPSILON) continue;

            const side = previousRelativeX >= 0 ? 1 : -1;
            this.mesh.position.x = t.x + side * halfW;
            // On n'annule la vitesse que si le joueur avançait vers la plateforme
            if (Math.sign(this.velocityX) === -side) this.velocityX = 0;
        }

        // --- Axe Y ---
        // Le saut est testé AVANT de réinitialiser grounded
        if (this.jumpPressed && this.grounded) this.velocityY = this.jumpSpeed;

        this.velocityY -= this.gravity * dt;
        const platformVelocityY = supportPlatform?.velocityY ?? 0;
        this.mesh.position.y += (this.velocityY + platformVelocityY) * dt;
        this.grounded = false;
        this.groundPlatform = null;

        for (const solid of solids) {
            const t = solid.getTransform();
            const halfW = (this.width + t.w) / 2;
            const halfH = (this.height + t.h) / 2;
            if (!this.penetrates(t, halfW, halfH)) continue;

            const prev = previousSolidPosition(solid);
            const previousRelativeY = previousY - prev.y;

            if (previousRelativeY >= halfH - COLLISION_EPSILON) {
                // venait du dessus : atterrit
                this.mesh.position.y = t.y + halfH;
                this.velocityY = 0;
                this.grounded = true;
                if (solid instanceof MovingPlatform) this.groundPlatform = solid;
            } else if (previousRelativeY <= -halfH + COLLISION_EPSILON) {
                // venait du dessous : se cogne la tête
                this.mesh.position.y = t.y - halfH;
                if (this.velocityY > 0) this.velocityY = 0;
            } else {
                // déjà à la même hauteur (ex. plateforme mobile en diagonale) : on sort par le côté le plus proche
                const side = this.mesh.position.x >= t.x ? 1 : -1;
                this.mesh.position.x = t.x + side * halfW;
            }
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

    /** Chevauchement réel (au-delà de la tolérance) avec un solide. */
    private penetrates(t: AABB, halfW: number, halfH: number) {
        return (
            Math.abs(this.mesh.position.x - t.x) < halfW - COLLISION_EPSILON &&
            Math.abs(this.mesh.position.y - t.y) < halfH - COLLISION_EPSILON
        );
    }

    private get box(): AABB {
        return { x: this.mesh.position.x, y: this.mesh.position.y, w: this.width, h: this.height };
    }

    /** Place le personnage (ex. sur la porte d'entrée) et remet sa vitesse à zéro. */
    spawnAt(x: number, y: number) {
        this.mesh.position.set(x, y, 0);
        this.velocityX = 0;
        this.velocityY = 0;
        this.grounded = false;
        this.groundPlatform = null;
    }

    animateCharacter() { }

    dispose() {
        Game.instance?.playerController.removeCharacter(this);
    }
}