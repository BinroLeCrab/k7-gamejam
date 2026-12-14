import { Color, PerspectiveCamera, WebGPURenderer } from 'three/webgpu';
import { MeshBasicMaterial } from 'three/webgpu';
import { Mesh } from 'three/webgpu';
import { BoxGeometry } from 'three/webgpu';
import { Scene } from 'three/webgpu';
import { Pane } from 'tweakpane';
import CameraManager from './CameraManager';
import { K7 } from '../constant/K7';
import Character from '../game/objects/Character';

type SceneOptions = {
    renderer: WebGPURenderer;
    debugger: Pane;
    renderWidth: number;
    renderHeight: number;
};

export default class MainScene extends Scene {
    renderer: WebGPURenderer;
    debugger: Pane;
    cameraManager: CameraManager;
    renderWidth: number;
    renderHeight: number;
    declare cubeR: Mesh;
    declare cubeG: Mesh;
    declare cubeB: Mesh;

    constructor(options: SceneOptions) {
        super();

        this.renderer = options.renderer;
        this.debugger = options.debugger;

        this.renderWidth = options.renderWidth;
        this.renderHeight = options.renderHeight;
        this.cameraManager = new CameraManager({
            renderer: this.renderer,
            debugger: this.debugger,
            renderWidth: this.renderWidth,
            renderHeight: this.renderHeight,
        });

        this.background = new Color(0x000000);

    }
}
