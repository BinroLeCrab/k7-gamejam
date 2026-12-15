import * as THREE from 'three/webgpu';
import { webgl } from '../../../main';
import Game from '../Game';
import { texture, uv, vec2 } from 'three/tsl';
import { AABB, DoorDesc, LevelDesc } from './types';
import Sprite from '../objects/Sprite';
import Door from '../objects/Door';
import Orbe from '../objects/Orbe';

type Bounds = { l: number; r: number; t: number; b: number };

export default class Level {
    desc: LevelDesc;
    platforms: Sprite[] = [];
    doors: Door[] = [];
    orbes: Orbe[] = [];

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
            this.platforms.push(new Sprite(p.name, p.atlasName, p.position, p.color));
        });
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
}
