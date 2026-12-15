import AtlasManager from './atlas/AltasManager';
import LayerManager from "./LayerManager";
import PlayerController from "./PlayerController";
import Level from './levels/Level';
import Character from './objects/Character';
import { webgl } from '../../main';
import Time from '../utils/Time';
import { level0Desc } from './levels/0/description';
import { LevelManager } from './levels/LevelManager';

export default class Game {

    static instance: Game | null = null;
    declare layerManager: LayerManager;
    declare playerController: PlayerController;
    declare levelManager: LevelManager;
    declare atlasManager: AtlasManager;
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
      this.createCharacter();
      this.levelManager.init();
        this.isPlaying = true;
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
        this.playerController.update();
        this.character.update();
        this.levelManager.update();
    }

}

