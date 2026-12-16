import Sprite from './Sprite';
import gsap from 'gsap';
import Game from '../Game';
import { OrbeDesc } from '../levels/types';

export default class Orbe extends Sprite {
    hasBeenCollected: boolean = false;

    constructor(desc: OrbeDesc, options: { alwaysVisible?: boolean } = {}) {

        desc.scale = 5;

        super({ ...desc, ...options });
    }

    toggleVisibility(currentLayer: number | null, savedLayer: number | null) {
        if (this.hasBeenCollected) {
            return;
        }

        super.toggleVisibility(currentLayer, savedLayer);
    }

    collect() {
        gsap.killTweensOf(this.transitionProgress);
        this.mesh.visible = false;
        this.visible = false;

        Game.instance?.playerController.inventory.addOrbe(this);
        this.hasBeenCollected = true;
        console.log(`Orbe ${this.id} collected!`);
    }
}
