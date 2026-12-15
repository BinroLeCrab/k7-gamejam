import * as THREE from 'three/webgpu';
import { webgl } from '../../../main';
import Game from '../Game';
import { texture, uv, vec2 } from 'three/tsl';
import { AABB, DoorDesc, LevelDesc } from './types';
import Sprite from '../objects/Sprite';
import Door from '../objects/Door';
import Orbe from '../objects/Orbe';
import MovingPlatform from '../objects/MovingPlatform';

type Bounds = { l: number; r: number; t: number; b: number };

export default class Level {
    desc: LevelDesc;
    platforms: (Sprite | MovingPlatform)[] = [];
    doors: Door[] = [];
    orbes: Orbe[] = [];

    exitDoor!: Door;
    entryDoor!: Door;

    constructor(desc: LevelDesc) {
        this.desc = desc;
    }

    createLevel() {
        this.createPlatforms();
        this.createDoors();
        this.createOrbes();
    }

    createOrbes() {
        this.desc.orbes?.forEach((o) => {
            this.orbes.push(new Orbe(o.name, o.atlasName, o.position, o.color));
        });
    }

    createPlatforms() {
        this.desc.platforms.forEach((p) => {
            if (p.type === 'moving') {
                this.platforms.push(new MovingPlatform(p.name, p.atlasName, p.position, p.color, p.direction));
            } else {
                this.platforms.push(new Sprite(p.name, p.atlasName, p.position, p.color));
            }
        });
    }

    getPlatforms(): (Sprite | MovingPlatform)[] {
        return this.platforms
            .filter((p) => p.visible);
    }

    createDoors() {
        this.exitDoor = new Door(this.desc.exit.name, this.desc.exit.atlasName, this.desc.exit.position);
        this.entryDoor = new Door(this.desc.entry.name, this.desc.entry.atlasName, this.desc.entry.position)
    }

    getPlatformTransforms(): AABB[] {
        return this.platforms
            .filter((p) => p.visible)
            .map((p) => p.getTransform());
    }

    getExitDoorTransform(): AABB {
        return this.exitDoor.getTransform();
    }

    getOrbes(): Orbe[] {
        return this.orbes
            .filter((o) => o.visible);
    }

    getEntryDoorTransform(): AABB {
        return this.entryDoor.getTransform();
    }

    destroyLevel() {
        //we keep references in case we need to recreate the level.
        this.platforms.forEach((p) => {
            webgl.scene.remove(p.mesh);
        });
        webgl.scene.remove(this.exitDoor.mesh, this.entryDoor.mesh);
    }

    update() {
        this.platforms.forEach((p) => p.update());
        this.orbes.forEach((o) => o?.update());
    }
}
