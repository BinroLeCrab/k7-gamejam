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
        this.createLevel();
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
        for (const d of [this.desc.entry, this.desc.exit]) {
            if (!d) continue;
            this.doors.push(new Door(d.name, d.atlasName, d.position));
        }
    }

    getPlatformTransforms(): AABB[] {
        return this.platforms
            .filter((p) => p.visible)
            .map((p) => p.getTransform());
    }

    getOrbes(): Orbe[] {
        return this.orbes
            .filter((o) => o.visible);
    }
}
