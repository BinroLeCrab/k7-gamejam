import Sprite from "./Sprite";
import * as THREE from 'three/webgpu'

export default class Door extends Sprite {
  constructor(name: string, atlasName: string, pos: THREE.Vector2Like) {
    super(name, atlasName, pos, 'all')

  }
};
