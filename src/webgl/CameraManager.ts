import { OrthographicCamera, WebGPURenderer } from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/Addons.js';
import { FolderApi, Pane } from 'tweakpane';
import * as THREE from 'three/webgpu';
import inputManager from '../game/InputManager';
import Game from '../game/Game';
import gsap from 'gsap';

type CameraManagerOptions = {
    renderer: WebGPURenderer;
    debugger: Pane;
    renderWidth: number;
    renderHeight: number;
};

export default class CameraManager {
    renderer: WebGPURenderer;
    debugger: Pane;
    camera: OrthographicCamera;
    renderWidth: number;
    renderHeight: number;
    controls: OrbitControls;
    debugFolder: FolderApi;
    private readonly viewSize = 10;
    declare aspect: number;
    isZoomedOut = false;
    cameraZoomOut = 0.3;
    cameraZoomIn = 1;
    /** false dans l'éditeur : la caméra ne suit pas le personnage et ignore le bouton caméra. */
    gameplayEnabled = true;
    marginLimits = { x: 1, y: 1.5 };

    constructor(options: CameraManagerOptions) {
        this.renderer = options.renderer;
        this.debugger = options.debugger;
        this.renderWidth = options.renderWidth;
        this.renderHeight = options.renderHeight;

        this.camera = this.createCamera();
        this.controls = this.createControls();

        this.setupEventListeners();

        this.debugFolder = this.createDebugFolder()!; //FIXME:
    }

    createCamera() {
        const camera = new THREE.OrthographicCamera(
            (-this.viewSize * this.aspect) / 2, // left
            (this.viewSize * this.aspect) / 2, // right
            this.viewSize / 2, // top
            -this.viewSize / 2, // bottom
            0.1, // near
            100, // far
        );

        camera.position.z = 5;
        camera.lookAt(0, 0, 0);

        return camera;
    }

    resetCameraPosition() {
        this.camera.position.set(0, 0, 5);
        this.controls.target.set(0, 0, 0);
        this.controls.update();
    }

    createControls() {
        const controls = new OrbitControls(this.camera, this.renderer.domElement);

        const savedPosition = JSON.parse(sessionStorage.getItem('cameraPosition')!);
        const savedTarget = JSON.parse(sessionStorage.getItem('cameraTarget')!);

        if (savedPosition) this.camera.position.set(savedPosition.x, savedPosition.y, savedPosition.z);
        if (savedTarget) controls.target.set(savedTarget.x, savedTarget.y, savedTarget.z);
        controls.enabled = false;
        controls.update();

        return controls;
    }

    resize(width: number, height: number) {
        this.renderWidth = width;
        this.renderHeight = height;
        this.aspect = this.renderWidth / this.renderHeight;

        this.camera.left = (-this.viewSize * this.aspect) / 2;
        this.camera.right = (this.viewSize * this.aspect) / 2;
        this.camera.top = this.viewSize / 2;
        this.camera.bottom = -this.viewSize / 2;
        this.camera.updateProjectionMatrix(); // indispensable
    }

    setupEventListeners() {
        this.controls.addEventListener('change', this.controlsChangeHandler.bind(this));
        inputManager.on('change-camera', () => {
            if (!this.gameplayEnabled) return;
            gsap.to(this.camera, {
                zoom: this.isZoomedOut ? this.cameraZoomIn : this.cameraZoomOut,
                onUpdate: this.cameraChangedHandler,
            });
            this.isZoomedOut = !this.isZoomedOut;
        });
    }

    controlsChangeHandler() {
        sessionStorage.setItem('cameraPosition', JSON.stringify(this.camera.position));
        sessionStorage.setItem('cameraTarget', JSON.stringify(this.controls.target));
    }

    /** Suit le personnage en douceur, sans montrer au-delà des limites du niveau (les décors) quand il y en a. */
    update() {
        if (!this.gameplayEnabled) return;

        const char = Game.instance!.character;
        if (!char) return;

        let x = THREE.MathUtils.lerp(this.camera.position.x, char.mesh.position.x, 0.1);
        let y = THREE.MathUtils.lerp(this.camera.position.y, char.mesh.position.y, 0.1);

        const limits = Game.instance!.levelManager.currentLevel?.levelLimits;
        if (limits) {
            // demi-taille de la vue en unités monde, zoom compris
            const halfW = (this.camera.right - this.camera.left) / (2 * this.camera.zoom);
            const halfH = (this.camera.top - this.camera.bottom) / (2 * this.camera.zoom);
            x = this.clampCamera(limits.left + this.marginLimits.x + halfW, limits.right - this.marginLimits.x - halfW, x);
            y = this.clampCamera(limits.bottom + this.marginLimits.y + halfH, limits.top - this.marginLimits.y - halfH, y);
        }

        this.camera.position.set(x, y, 5);
    }

    /** Borne la caméra ; si le niveau est plus petit que la vue, la centre dessus. */
    clampCamera(min: number, max: number, value: number) {
        return min > max ? (min + max) / 2 : THREE.MathUtils.clamp(value, min, max);
    }

    cameraChangedHandler = () => {
        this.camera.updateProjectionMatrix();
    };

    /**
     * Debug
     */
    createDebugFolder() {
        if (!this.debugger) return;
        const cameraFolder = this.debugger.addFolder({ title: 'Camera' });

        cameraFolder.addBinding(this.camera, 'zoom', { min: 1, max: 5 }).on('change', this.cameraChangedHandler);
        cameraFolder
            .addBinding(this, 'cameraZoomIn', { min: 0, max: 5, step: 0.01 })
            .on('change', this.cameraChangedHandler);
        cameraFolder
            .addBinding(this, 'cameraZoomOut', { min: 0, max: 5, step: 0.01 })
            .on('change', this.cameraChangedHandler);
        cameraFolder.addButton({ title: 'Reset Camera' }).on('click', () => {
            sessionStorage.removeItem('cameraPosition');
            sessionStorage.removeItem('cameraTarget');
            this.resetCameraPosition();
        });
        cameraFolder.addBinding(this.controls, 'enabled');

        return cameraFolder;
    }
}
