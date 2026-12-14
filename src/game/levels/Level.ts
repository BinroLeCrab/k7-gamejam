import * as THREE from 'three/webgpu';
import { webgl } from '../../../main';
import Game from '../Game';
import { texture, uv, vec2 } from 'three/tsl';
import { AABB, LevelDesc } from './types';
import Sprite from '../objects/Sprite';
import Orbe from '../objects/Orbe';

export default class Level {
    desc: LevelDesc;
    platforms: Sprite[] = [];
    orbes: Orbe[] = [];

    constructor(desc: LevelDesc) {
        this.desc = desc;
        this.createLevel();
    }

    createLevel() {
        this.createPlatforms();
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
