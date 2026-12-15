import Sprite from './Sprite';
import { K7 } from '../../constant/K7';
import Game from '../Game';
import { OrbeDesc } from '../levels/types';

export default class Orbe extends Sprite {
    hasBeenCollected: boolean = false;

    constructor(desc: OrbeDesc, options: { alwaysVisible?: boolean } = {}) {
        super({ ...desc, ...options });
    }

    toggleVisibility(currentLayer: number | null, savedLayer: number | null) {
        if (this.hasBeenCollected) {
            return;
        }

        if (
            (currentLayer != null && K7[currentLayer] === this.color) ||
            (savedLayer != null && K7[savedLayer] === this.color)
        ) {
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
        console.log(`Orbe ${this.id} collected!`);
    }
}
