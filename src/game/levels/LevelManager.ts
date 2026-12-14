import Game from '../Game';
import { level0Desc } from './0/description';
import { level1Desc } from './1/description';
import Level from './Level';
import gsap from 'gsap';

export class LevelManager {
    declare currentLevel: Level;
    levels: Level[] = [];
    isLevelReady = true;
    transitionElem: HTMLDivElement

    constructor() {
        this.createLevels();
        this.transitionElem = document.querySelector('#transition');
        this.transitionElem.style.opacity = '0';
    }

    init() {
        Game.instance.character.on('onExitTouched', () => {
            if (this.isLevelReady) {
                console.log('coucou');
                this.onLevelCompleted();
            }
        });
    }

    createLevels() {
        this.currentLevel = new Level(level1Desc);
    }

    onLevelCompleted() {
        this.isLevelReady = false;
        gsap.to(this.transitionElem, {
            opacity: 1,
        });
    }

    nextLevel() {}
}
