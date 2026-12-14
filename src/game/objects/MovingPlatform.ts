import * as THREE from 'three/webgpu';
import Sprite from "./Sprite";
import { K7Color } from '../../constant/K7';
import gsap from 'gsap';

export default class MovingPlatform extends Sprite {

    direction: "horizontal" | "vertical" = "horizontal";
    distance: number = 3;
    duration: number = 5;
    speed: number = 1;
    delay: number = 0;

    constructor(name: string, atlasName: string, pos: THREE.Vector2Like, color: K7Color, direction: "horizontal" | "vertical" = "horizontal") {
        super(name, atlasName, pos, color);

        this.direction = direction;

        this.animate();
    }

    animate() {
        gsap.to(this.mesh.position, {
            [this.direction === "horizontal" ? "x" : "y"]: `+=${this.distance}`,
            duration: this.duration / this.speed,
            repeat: -1,
            yoyo: true,
            delay: this.delay,
            ease: "power1.inOut",
            onUpdate: () => {
                this.updateTransform();
            }
        });
    }
}