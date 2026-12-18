import { WebGPURenderer } from 'three/webgpu';
import { Pane } from 'tweakpane';
import MainScene from './MainScene';
import Game from '../game/Game';
import type LevelEditor from '../editor/LevelEditor';
import { StartScreen } from '../game/screen/StartScreen';
import { EndScreen } from '../game/screen/EndScreen';
import TransitionObject from '../game/objects/TransitionObject';
import PostProcessing from './PostProcessing';
import PerfOverlay from './PerfOverlay';
import AudioManager from '../game/AudioManager';

export type AppMode = 'game' | 'editor';

export default class WebGLApp {
    renderWidth: number;
    renderHeight: number;

    declare renderer: WebGPURenderer;
    declare debugger: Pane;

    declare scene: MainScene;
    declare game: Game;
    declare editor: LevelEditor;
    declare startScreen: StartScreen;
    declare endScreen: EndScreen;
    declare transitionObj: TransitionObject;
    declare postProcessing: PostProcessing;
    perfOverlay: PerfOverlay | null = null;

    mode: AppMode = 'game';

    constructor(options = {}) {
        this.renderWidth = window.innerWidth;
        this.renderHeight = window.innerHeight;
    }

    async init(mode: AppMode = 'game') {
        this.mode = mode;
        this.renderer = await this.createRenderer();
        this.debugger = this.createDebugger();
        this.scene = this.createMainScene();
        this.postProcessing = new PostProcessing(
            this.renderer,
            this.scene,
            this.scene.cameraManager.camera,
            this.debugger,
        );
        this.transitionObj = new TransitionObject();
        if (PerfOverlay.isEnabled(mode)) this.perfOverlay = new PerfOverlay(this.renderer);

        if (mode === 'editor') {
            // Chargé à la demande : l'éditeur n'alourdit pas le jeu
            const { default: LevelEditor } = await import('../editor/LevelEditor');
            this.debugger.hidden = true;
            this.scene.cameraManager.gameplayEnabled = false;
            this.editor = new LevelEditor();
            this.game = this.editor.game;
            await this.editor.init();
        } else {
            this.startScreen = new StartScreen();
            this.endScreen = new EndScreen();
            this.game = new Game();
            await this.game.init();
        }

        this.resize();

        this.setupEventListeners();
    }

    async createRenderer() {
        const renderer = new WebGPURenderer({
            canvas: document.querySelector('canvas')!, //FIXME:
            // mesure exacte du temps GPU pour le compteur de performances (si le GPU le permet)
            trackTimestamp: PerfOverlay.isEnabled(this.mode),
        });
        await renderer.init();
        return renderer;
    }

    createMainScene() {
        const scene = new MainScene({
            renderer: this.renderer,
            debugger: this.debugger,
            renderWidth: this.renderWidth,
            renderHeight: this.renderHeight,
        });

        return scene;
    }

    resize() {
        this.renderer.setSize(this.renderWidth, this.renderHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        this.scene.cameraManager.resize(this.renderWidth, this.renderHeight);

        // this.scene.resize(this.renderWidth, this.renderHeight);
    }

    render() {
        if (this.perfOverlay) this.perfOverlay.measure(() => this.postProcessing.render());
        else this.postProcessing.render();
    }

    /**
     * Events
     */
    setupEventListeners() {
        window.addEventListener('resize', this.resizeHandler.bind(this));
        this.tickHandler();
    }

    resizeHandler() {
        this.renderWidth = window.innerWidth;
        this.renderHeight = window.innerHeight;

        this.resize();
    }

    tickHandler() {
        window.requestAnimationFrame(this.tickHandler.bind(this));

        if (this.mode === 'editor') {
            this.editor.update();
        } else {
            this.game.update();
            this.scene.cameraManager.update();
        }
        this.render();
    }

    /**
     * Debug
     */
    createDebugger() {
        const pane = new Pane({ title: 'WebGL App', expanded: false });
        // Panneau de réglages réservé au travail en local ; ?debug l'affiche ailleurs (?debug=0 le masque partout)
        pane.hidden = !WebGLApp.isDebugVisible();
        return pane;
    }

    private static isDebugVisible() {
        const param = new URLSearchParams(window.location.search).get('debug');
        if (param !== null) return param !== '0' && param !== 'false';
        const host = window.location.hostname;
        return host === 'localhost' || host === '[::1]' || host.startsWith('127.') || host.endsWith('.localhost');
    }
}
