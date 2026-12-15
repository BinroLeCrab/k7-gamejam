import { OrthographicCamera, WebGPURenderer } from 'three/webgpu';
import { PerspectiveCamera } from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/Addons.js';
import { FolderApi, FolderParams, Pane } from 'tweakpane';
import * as THREE from 'three/webgpu';
import inputManager from '../game/InputManager';
import Game from '../game/Game';
import { lerp } from 'three/src/math/MathUtils.js';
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
    deadZone = { x: 2, y: 1 };
    isZoomedOut = false;
    cameraZoomOut = 0.3;
    cameraZoomIn = 1;
    /** false dans l'éditeur : la caméra ne suit pas le personnage et ignore le bouton caméra. */
    gameplayEnabled = true;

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
        camera.lookAt(0, 0, 0)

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

    update() {
        if (!this.gameplayEnabled) return;
        const char = Game.instance!.character;
        if (!char) return;

        const posChar = { x: char.mesh.position.x, y: char.mesh.position.y };
        // if (this.inDeadZone(posChar)) return;
        let newPos = { x: 0, y: 0 };
        newPos.x = lerp(this.camera.position.x, posChar.x, 0.1);
        newPos.y = lerp(this.camera.position.y, posChar.y, 0.1);
        this.camera.position.set(newPos.x, newPos.y, 5);
    }

    inDeadZone(char: THREE.Vector2Like) {
        const inX =
            char.x < this.camera.position.x + this.deadZone.x && char.x > this.camera.position.x - this.deadZone.x;
        const inY =
            char.x < this.camera.position.y + this.deadZone.y && char.y > this.camera.position.y - this.deadZone.y;
        console.log(this.camera.position.x + this.deadZone.x);
        return inX && inY;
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
        cameraFolder.addBinding(this.controls, 'enabled')

        return cameraFolder;
    }
}
