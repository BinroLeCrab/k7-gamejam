import Sprite from './Sprite';
import gsap from 'gsap';
import Game from '../Game';
import { OrbeDesc } from '../levels/types';
import AudioManager from '../AudioManager';
import { randomInt } from '../../utils/Math';

export default class Orbe extends Sprite {
    hasBeenCollected: boolean = false;

    levitationAmplitude: number = 0.003;
    levitationFrequency: number = 0.0025;

    collectSound: string[] = ['orbe_1', 'orbe_2', 'orbe_3', 'orbe_4'];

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

        AudioManager.instance?.playSound(this.collectSound[randomInt(0, this.collectSound.length - 1)]);
        Game.instance?.playerController.inventory.addOrbe(this);
        this.hasBeenCollected = true;
        console.log(`Orbe ${this.id} collected!`);
    }

    update() {
        if (this.hasBeenCollected) {
            return;
        }

        super.update();

        const time = Game.instance!.time.elapsed;


        this.mesh.position.y += Math.sin(time * this.levitationFrequency) * this.levitationAmplitude;

    }
}
