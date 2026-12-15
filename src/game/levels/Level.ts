import { AABB, LevelDesc } from './types';
import Sprite from '../objects/Sprite';
import Door from '../objects/Door';
import Orbe from '../objects/Orbe';
import MovingPlatform from '../objects/MovingPlatform';

export default class Level {
    desc: LevelDesc;
    platforms: (Sprite | MovingPlatform)[] = [];
    orbes: Orbe[] = [];
    declare entryDoor: Door;
    declare exitDoor: Door;

    exitDoor!: Door;
    entryDoor!: Door;

    constructor(desc: LevelDesc) {
        this.desc = desc;
    }

    get name() {
        return this.desc.name;
    }

    /** Crée les objets du niveau à partir de sa description. Peut être rappelé après destroyLevel(). */
    createLevel() {
        this.createPlatforms();
        this.createDoors();
        this.createOrbes();
    }

    createOrbes() {
        this.orbes = this.desc.orbes.map((o) => new Orbe(o));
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
        this.entryDoor = new Door(this.desc.entry);
        this.exitDoor = new Door(this.desc.exit);
    }

    getPlatformTransforms(): AABB[] {
        return this.platforms.filter((p) => p.visible).map((p) => p.getTransform());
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

    /** Retire tous les objets de la scène. La description est conservée pour recréer le niveau. */
    destroyLevel() {
        [...this.platforms, ...this.orbes, this.entryDoor, this.exitDoor].forEach((s) => s?.dispose());
        this.platforms = [];
        this.orbes = [];
    }

    update() {
        this.platforms.forEach((p) => p.update());
        this.orbes.forEach((o) => o?.update());
    }
}
