import Game from '../Game';
import { level0Desc } from './0/description';
import { level1Desc } from './1/description';
import Level from './Level';
import gsap from 'gsap';
import { levels } from './levels';
import { EventEmitter } from '../../utils/EventEmitter';

export class LevelManager extends EventEmitter {
    declare currentLevel: Level;
    levels: Level[] = [];
    isLevelReady = true;
    transitionElem: HTMLDivElement | null;

    constructor() {
        super()
        this.createLevels();
        this.transitionElem = document.querySelector('#transition');
        this.transitionElem!.style.opacity = '0';
    }

    init() {
        Game.instance!.character.on('onExitTouched', () => {
            if (this.isLevelReady) {
                this.onLevelCompleted();
            }
        });
        this.loadNextLevel();
    }

    createLevels() {
        levels.forEach((lDesc) => {
            this.levels.push(new Level(lDesc));
        });
    }

    loadNextLevel = () => {
        let i = 0;
        if (this.currentLevel) {
            this.currentLevel.destroyLevel();
            i = this.levels.indexOf(this.currentLevel);
            i += 1;
            if (i > this.levels.length - 1) {
                //end
                return;
            }
        }
        this.currentLevel = this.levels[i];
        this.currentLevel.createLevel();

        //todo faire une transition plus tard
        gsap.to(this.transitionElem, {
            opacity: 0,
        });
        this.trigger('onLevelLoaded', [this.currentLevel])
        this.isLevelReady = true;
    }

    onLevelCompleted() {
        this.isLevelReady = false;
        gsap.to(this.transitionElem, {
            opacity: 1,
            onComplete: this.loadNextLevel
        });
    }

    update() {
        this.currentLevel.update();
    }
}
