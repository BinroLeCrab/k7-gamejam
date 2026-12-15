import Game from '../Game';
import Level from './Level';
import gsap from 'gsap';
import { levels } from './levels';
import { EventEmitter } from '../../utils/EventEmitter';
import { webgl } from '../../../main';

export class LevelManager extends EventEmitter {
    declare currentLevel: Level;
    levels: Level[] = [];
    isLevelReady = true;
    transitionElem: HTMLDivElement | null;

    constructor() {
        super();
        this.createLevels();
        this.transitionElem = document.querySelector('#transition')!;
        this.transitionElem.style.opacity = '0';
        this.createDebugFolder();
    }

    init() {
        Game.instance!.character.on('onExitTouched', () => {
            if (this.isLevelReady) {
                this.onLevelCompleted();
            }
        });

        // ?level=<nom> permet de démarrer directement sur un niveau (bouton « Tester » de l'éditeur)
        const requested = new URLSearchParams(window.location.search).get('level');
        const index = requested ? this.levels.findIndex((l) => l.name === requested) : -1;
        if (requested && index === -1) console.warn(`Niveau « ${requested} » introuvable, démarrage au premier.`);
        this.loadLevel(Math.max(index, 0));
    }

    createLevels() {
        this.levels = levels.map((desc) => new Level(desc));
    }

    loadLevel(index: number) {
        const level = this.levels[index];
        if (!level) return;

        this.currentLevel?.destroyLevel();
        this.currentLevel = level;
        this.currentLevel.createLevel();

        //todo faire une transition plus tard
        gsap.to(this.transitionElem, {
            opacity: 0,
        });
        this.trigger('onLevelLoaded', [this.currentLevel]);
        this.isLevelReady = true;
    }

    loadNextLevel = () => {
        const i = this.currentLevel ? this.levels.indexOf(this.currentLevel) + 1 : 0;
        if (i > this.levels.length - 1) {
            //end
            return;
        }
        this.loadLevel(i);
    };

    onLevelCompleted() {
        this.isLevelReady = false;
        gsap.to(this.transitionElem, {
            opacity: 1,
            onComplete: this.loadNextLevel,
        });
    }

    /**
     * Debug
     */
    createDebugFolder() {
        const folder = webgl.debugger.addFolder({ title: 'Niveaux' });
        const params = { level: 0 };
        folder
            .addBinding(params, 'level', {
                label: 'niveau',
                options: Object.fromEntries(this.levels.map((l, i) => [l.name, i])),
            })
            .on('change', (e) => {
                if (this.levels[e.value] !== this.currentLevel) this.loadLevel(e.value);
            });
        this.on('onLevelLoaded', (level: Level) => {
            params.level = this.levels.indexOf(level);
            folder.refresh();
        });
        folder.addButton({ title: 'Recharger le niveau' }).on('click', () => {
            this.loadLevel(this.levels.indexOf(this.currentLevel));
        });
        folder.addButton({ title: "Ouvrir l'éditeur de niveaux" }).on('click', () => {
            const name = this.currentLevel?.name;
            window.location.href = '/editor' + (name ? `?level=${encodeURIComponent(name)}` : '');
        });
    }

    update() {
        this.currentLevel.update();
    }
}
