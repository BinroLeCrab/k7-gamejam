import * as THREE from 'three/webgpu';
import Sprite from "./Sprite";
import { K7, K7Color } from '../../constant/K7';
import Game from '../Game';

export default class Orbe extends Sprite {

    hasBeenCollected: boolean = false;

    constructor(name: string, atlasName: string, pos: THREE.Vector2Like, color: K7Color) {
        super(name, atlasName, pos, color);
    }

    toggleVisibility = (currentLayer: number | null, savedLayer: number | null) => {

        if (this.hasBeenCollected) {
            // console.warn(`Orbe ${this.name} deja collecté`);
            return;
        }

        if (currentLayer != null && K7[currentLayer] === this.color
            || savedLayer != null && K7[savedLayer] === this.color) {
            this.mesh.visible = true;
            this.visible = true;
        } else {
            this.mesh.visible = false;
            this.visible = false;
        }

    }

    collect() {
        this.mesh.visible = false;
        this.visible = false;

        Game.instance?.playerController.inventory.addOrbe(this);
        this.hasBeenCollected = true;
        console.log(`Orbe ${this.name} collected!`);
    }
}