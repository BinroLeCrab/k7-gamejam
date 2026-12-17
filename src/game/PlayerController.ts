import Character from './objects/Character';
import Game from './Game';
import inputManager from "./InputManager";
import Inventory from "./Inventory";
import Level from './levels/Level';
import AudioManager from './AudioManager';

export default class PlayerController {
    characters: Character[] = [];
    inventory: Inventory;

    private keys = { left: false, right: false, space: false };
    private joystickX = 0;

    DEV_respawnCharacter: boolean = true;

    constructor() {
        this.inventory = new Inventory();
        this.setupEventListeners();
    }

    gameIsPlaying(): boolean {
        return Game.instance?.isPlaying ?? false;
    }

    setupEventListeners() {
        // À adapter selon ce que ton InputManager envoie (je suppose un nombre entre -1 et 1,
        // avec 0 quand le joystick est relâché)
        inputManager.on('joystick-move', (x: number) => {

            if (!this.gameIsPlaying()) return;

            this.joystickX = x;
        });
        inputManager.on('jump', () => {

            if (!this.gameIsPlaying()) return;

            AudioManager.instance?.playSound('jump');

            this.keys.space = true;
        });
        inputManager.on('jump-released', () => {

            if (!this.gameIsPlaying()) return;

            this.keys.space = false;
        });

        document.addEventListener('keydown', (e) => this.setKey(e.key, true));
        document.addEventListener('keyup', (e) => this.setKey(e.key, false));

        // Évite une touche "coincée" si la fenêtre perd le focus
        window.addEventListener('blur', () => {
            this.keys.left = false;
            this.keys.right = false;
            this.keys.space = false;
        });
        Game.instance?.levelManager.on('onLevelLoaded', this.onLevelLoaded);
    }
    onLevelLoaded = (level: Level) => {
        this.moveCharacterToEntry(level);
    };

    moveCharacterToEntry(level: Level) {
        this.characters.forEach((character) => this.respawn(character, level));
    }

    /** Fait réapparaître le personnage sur la porte d'entrée du niveau courant. */
    respawn(character: Character, level = Game.instance?.levelManager.currentLevel) {
        const entry = level?.getEntryDoorTransform();
        const y = entry ? entry.y - entry.h / 2 + character.height / 2 : 0;
        character.spawnAt(entry?.x ?? 0, y);
    }

    private setKey(key: string, pressed: boolean) {
        if (key === 'd') this.keys.right = pressed;
        // else if (key === ' ') this.keys.space = pressed;
        else if (key === 'q') this.keys.left = pressed;
    }

    get axis(): number {
        const keyboard = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
        return keyboard !== 0 ? keyboard : this.joystickX;
    }

    addCharacter(character: Character) {
        this.characters.push(character);
    }

    removeCharacter(character: Character) {
        const index = this.characters.indexOf(character);
        if (index !== -1) this.characters.splice(index, 1);
    }

    resetCharacters() {
        this.characters = [];
    }

    update() {
        const axis = this.axis;
        for (const character of this.characters) {
            character.inputX = axis;
            character.jumpPressed = this.keys.space;

            if (this.DEV_respawnCharacter && character.mesh.position.y < -10) {
                this.respawn(character);
            }
        }
    }
}