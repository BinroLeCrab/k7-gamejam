import * as THREE from 'three/webgpu';
import Sprite from "./Sprite";
import { K7Color } from '../../constant/K7';

export default class Orbe extends Sprite {

    constructor(name: string, atlasName: string, pos: THREE.Vector2Like, color: K7Color) {
        super(name, atlasName, pos, color);
    }

}