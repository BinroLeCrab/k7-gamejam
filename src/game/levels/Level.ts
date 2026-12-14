import * as THREE from 'three/webgpu';
import { webgl } from '../../../main';
import Game from '../Game';
import { texture, uv, vec2 } from 'three/tsl';
import { AABB, LevelDesc } from './types';
import Sprite from './Sprite';

export default class Level {
    desc: LevelDesc;
    platforms: Sprite[] = [];

    constructor(desc: LevelDesc) {
        this.desc = desc;
        this.createLevel();
    }

    createLevel() {
        this.createPlatforms();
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
}
