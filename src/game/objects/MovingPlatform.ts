import * as THREE from 'three/webgpu';
import Sprite from "./Sprite";
import { K7Color } from '../../constant/K7';
import Game from '../Game';

export default class MovingPlatform extends Sprite {

    direction: "horizontal" | "vertical" = "horizontal";
    distance: number = 3;
    // duration: number = 5;
    speed: number = 0.7;
    delay: number = 0;

    velocityX = 0;
    velocityY = 0;
    readonly previousPosition = new THREE.Vector2();

    private startPosition = 0;
    private progress = 0;
    private movingForward = true;
    private delayRemaining = 0;

    constructor(name: string, atlasName: string, pos: THREE.Vector2Like, color: K7Color, direction: "horizontal" | "vertical" = "horizontal") {
        super(name, atlasName, pos, color);

        this.direction = direction;
        this.startPosition = direction === "horizontal" ? pos.x : pos.y;
        this.previousPosition.set(pos.x, pos.y);
        this.delayRemaining = this.delay;
    }

    update() {
        // Convertit le delta en secondes et le limite pour éviter les grands sauts après un ralentissement.
        const dt = Math.min(Game.instance!.time.delta / 1000, 1 / 30);
        // Choisit l'axe du déplacement et garde la position précédente pour calculer vitesse et collisions.
        const axis = this.direction === "horizontal" ? "x" : "y";
        this.previousPosition.set(this.mesh.position.x, this.mesh.position.y);
        const previousAxisPosition = this.previousPosition[axis];
        let movementDt = dt;

        // Attend le délai initial; si celui-ci se termine pendant cette frame, utilise le temps restant.
        if (this.delayRemaining > 0) {
            movementDt = Math.max(0, dt - this.delayRemaining);
            this.delayRemaining = Math.max(0, this.delayRemaining - dt);
        }

        // Fait progresser le trajet à la vitesse demandée, de 0 à 1, sans dépasser l'arrivée.
        if (movementDt > 0 && this.speed > 0 && this.distance > 0) {
            this.progress = Math.min(this.progress + (this.speed * movementDt) / this.distance, 1);

            // Reproduit l'accélération puis le ralentissement de l'easing power1.inOut de GSAP.
            const easedProgress = this.progress < 0.5
                ? 2 * this.progress * this.progress
                : 1 - Math.pow(-2 * this.progress + 2, 2) / 2;
            // Interpole entre les deux extrémités, dans le sens du trajet actuel.
            const from = this.movingForward ? this.startPosition : this.startPosition + this.distance;
            const to = this.movingForward ? this.startPosition + this.distance : this.startPosition;
            this.mesh.position[axis] = THREE.MathUtils.lerp(from, to, easedProgress);

            // À l'arrivée, repart dans l'autre sens pour répéter le mouvement en aller-retour.
            if (this.progress === 1) {
                this.progress = 0;
                this.movingForward = !this.movingForward;
            }
        }

        // Met à jour la vitesse sur l'axe actif, puis synchronise la boîte de collision.
        const velocity = dt > 0 ? (this.mesh.position[axis] - previousAxisPosition) / dt : 0;
        this.velocityX = axis === "x" ? velocity : 0;
        this.velocityY = axis === "y" ? velocity : 0;
        this.updateTransform();
    }

    // animate() {
    //     gsap.to(this.mesh.position, {
    //         [this.direction === "horizontal" ? "x" : "y"]: `+=${this.distance}`,
    //         duration: this.duration / this.speed,
    //         repeat: -1,
    //         yoyo: true,
    //         delay: this.delay,
    //         ease: "power1.inOut",
    //         onUpdate: () => {
    //             this.updateTransform();
    //         }
    //     });
    // }
}