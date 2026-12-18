// @ts-ignore
import { Axis } from "axis-api";
import AtlasManager from './atlas/AltasManager';
import LayerManager from "./LayerManager";
import PlayerController from "./PlayerController";
import Character from './objects/Character';
import Time from '../utils/Time';
import { LevelManager } from './levels/LevelManager';
import AudioManager from "./AudioManager";

export default class Game {
    static instance: Game | null = null;
    declare layerManager: LayerManager;
    declare playerController: PlayerController;
    declare levelManager: LevelManager;
    declare atlasManager: AtlasManager;
    declare audioManager: AudioManager;
    declare time: Time
    public ppu = 1000;
    declare character: Character;
    public isPlaying = false;

    constructor() {
        console.log("Game initialized");

        if (Game.instance) {
            throw new Error("Game instance already exists.");
        }

        Game.instance = this;
    }

    async init() {
        this.time = new Time();
        this.atlasManager = await this.createAtlasLoader();
        this.layerManager = new LayerManager();
        this.levelManager = new LevelManager();
        this.playerController = new PlayerController();
        this.audioManager = new AudioManager();
        AudioManager.instance?.fadeInSound('intro', 1000);
        this.createCharacter();
        await this.levelManager.init();
    }

    start() {

        AudioManager.instance?.fadeSoundToSound('intro', 'music', 1000);
        console.log(`Je suis sur ${this.isAxisMachine() ? 'Axis' : 'Web'}`);
        this.isPlaying = true;
    }

    pause() {
        this.isPlaying = false;
    }

    resume() {
        this.isPlaying = true;
    }

    stop() {
        this.isPlaying = false;
    }

    reset() {
        this.init();
    }

    isAxisMachine(): boolean {
        return Axis.ipcRenderer !== null;
    }

    setupAxisListeners() {
        // Exit game events
        Axis.addEventListener("exit:attempted", this.exitAttemptedHandler);
        Axis.addEventListener("exit:canceled", this.exitCanceledHandler);
        Axis.addEventListener("exit:completed", this.exitCompletedHandler);
    }

    exitAttemptedHandler = () => {
        this.pause();
    }

    exitCanceledHandler = () => {
        this.resume();
    }

    exitCompletedHandler = () => {
        console.log("👋 Bye bye");
    }


    async createAtlasLoader() {
        const atlasLoader = new AtlasManager();
        atlasLoader.on('ready', () => console.log('ready'));
        await atlasLoader.startLoading();
        return atlasLoader;
    }

    createCharacter() {
        this.character = new Character();
    }

    update() {

        if (!this.isPlaying) return;

        this.playerController.update();
        this.levelManager.update();
        this.character.update();
    }

}

