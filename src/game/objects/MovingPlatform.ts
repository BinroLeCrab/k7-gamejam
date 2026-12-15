import * as THREE from 'three/webgpu';
import Sprite from './Sprite';
import Game from '../Game';
import { DEFAULT_MOVEMENT, PlatformDesc, PlatformMovement } from '../levels/types';
import { createRoute, Route, sampleRoute } from './movement';

/**
 * Plateforme qui suit le trajet décrit par `movement` (voir levels/types.ts).
 * Expose sa vitesse et sa position précédente pour que le personnage soit porté et que les collisions restent justes.
 */
export default class MovingPlatform extends Sprite {
    movement: PlatformMovement;
    route: Route;

    velocityX = 0;
    velocityY = 0;
    readonly previousPosition = new THREE.Vector2();

    private elapsed = 0;

    constructor(desc: PlatformDesc) {
        super(desc);
        this.movement = desc.movement ?? DEFAULT_MOVEMENT;
        this.route = createRoute(desc.position, this.movement);
        this.previousPosition.set(desc.position.x, desc.position.y);
    }

    update() {
        // Delta en secondes, plafonné pour éviter les grands sauts après un ralentissement.
        const dt = Math.min(Game.instance!.time.delta / 1000, 1 / 30);
        this.previousPosition.set(this.mesh.position.x, this.mesh.position.y);

        this.elapsed += dt;
        const { x, y } = sampleRoute(this.route, this.movement, this.elapsed);
        this.setPosition(x, y);

        this.velocityX = dt > 0 ? (x - this.previousPosition.x) / dt : 0;
        this.velocityY = dt > 0 ? (y - this.previousPosition.y) / dt : 0;
    }
}
