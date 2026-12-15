import * as THREE from 'three/webgpu';
import Game from '../Game';
import { texture, uv, vec2 } from 'three/tsl';
import { webgl } from '../../../main';
import { K7 } from '../../constant/K7';
import type { K7Color } from '../../constant/K7';
import { AABB } from '../levels/types';

export default class Sprite {
    declare atlasSize: { w: number; h: number };
    declare frameSize: { x: number; y: number; w: number; h: number };
    declare texture: THREE.Texture;
    declare mesh: THREE.Mesh;
    declare private transform: AABB;

    name: string;
    atlasName: string;
    color: K7Color;
    visible: boolean = true;

    constructor(name: string, atlasName: string, pos: THREE.Vector2Like, color: K7Color) {
        this.atlasName = atlasName;
        this.name = name;
        this.color = color;
        this.transform = { x: 0, y: 0, w: 0, h: 0 };
        this.createSprite();
        this.mesh.position.set(pos.x, pos.y, 0);
        this.transform.x = pos.x;
        this.transform.y = pos.y;

        if (this.color === 'all') {
            return;
        }
        Game.instance?.layerManager.on("layer-changed", (currentLayer: number | null, savedLayer: number | null) => {
            this.toggleVisibility(currentLayer, savedLayer);
        });

        this.toggleVisibility(
            Game.instance?.layerManager.currentLayer ?? null,
            Game.instance?.layerManager.savedLayer ?? null,
        );
    }

    setPosition(x: number, y: number) {
        this.mesh.position.set(x, y, this.mesh.position.z);
        this.transform.x = x;
        this.transform.y = y;
    }

    toggleVisibility = (currentLayer: number | null, savedLayer: number | null) => {
        if (
            (currentLayer != null && K7[currentLayer] === this.color) ||
            (savedLayer != null && K7[savedLayer] === this.color)
        ) {
            this.mesh.visible = true;
            this.visible = true;
        } else {
            this.mesh.visible = false;
            this.visible = false;
        }
    };

    initSizes() {
        this.atlasSize = Game.instance!.atlasManager.getMetaDataFromAtlas(this.atlasName).size;
        this.frameSize = Game!.instance!.atlasManager.getObjectFromAtlas(this.atlasName, this.name)!.frame;
        this.transform.w = this.frameSize.w / Game.instance!.ppu;
        this.transform.h = this.frameSize.h / Game.instance!.ppu;
        this.texture = Game.instance!.atlasManager.items[this.atlasName].texture;
    }

    createSprite() {
        this.initSizes();
        this.mesh = new THREE.Mesh(this.createGeometry(), this.createMaterial());
        webgl.scene.add(this.mesh);
        // this.mesh.lookAt(webgl.scene.cameraManager.camera.position);
    }

    createGeometry() {
        return new THREE.PlaneGeometry(this.frameSize.w / Game.instance!.ppu, this.frameSize.h / Game.instance!.ppu);
    }

    createMaterial() {
        const { x, y, w, h } = this.frameSize;
        const { w: aw, h: ah } = this.atlasSize;
        const u0 = x / aw;
        const v0 = 1 - (y + h) / ah; // bord bas de la région (origine en bas à gauche)

        const offset = vec2(u0, v0);
        const scale = vec2(w / aw, h / ah);

        const atlasUV = uv().mul(scale).add(offset);

        const material = new THREE.MeshBasicNodeMaterial();
        material.colorNode = texture(this.texture, atlasUV);
        material.transparent = true;
        return material;
    }

    updateTransform() {
        this.transform.x = this.mesh.position.x;
        this.transform.y = this.mesh.position.y;
    }

    getTransform() {
        return this.transform;
    }

    update() {
    }
}
