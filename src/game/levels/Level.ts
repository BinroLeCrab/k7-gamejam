import { AABB, DEFAULT_SET_Z, LevelDesc } from './types';
import Sprite from '../objects/Sprite';
import Door from '../objects/Door';
import Orbe from '../objects/Orbe';
import MovingPlatform from '../objects/MovingPlatform';
import Set from '../objects/Set';

type levelLimits = {
    left: number;
    right: number;
    top: number;
    bottom: number;
};

export default class Level {
    desc: LevelDesc;
    platforms: (Sprite | MovingPlatform)[] = [];
    sets: Sprite[] = [];
    orbes: Orbe[] = [];
    declare entryDoor: Door;
    declare exitDoor: Door;
    declare levelLimits: levelLimits | undefined;
    bg: Sprite | null = null;

    constructor(desc: LevelDesc) {
        this.desc = desc;
    }

    get name() {
        return this.desc.name;
    }

    /** Crée les objets du niveau à partir de sa description. Peut être rappelé après destroyLevel(). */
    createLevel() {
        this.createSets();
        this.createPlatforms();
        this.createDoors();
        this.createOrbes();
        this.setLevelLimits();
    }

    setLevelLimits() {
        const levelBonds = this.bg?.getTransform();
        this.levelLimits = {
            left: levelBonds ? levelBonds.x - levelBonds.w / 2 : 0,
            right: levelBonds ? levelBonds.x + levelBonds.w / 2 : 0,
            top: levelBonds ? levelBonds.y + levelBonds.h / 2 : 0,
            bottom: levelBonds ? levelBonds.y - levelBonds.h / 2 : 0,
        };
    }

    createSets() {
        this.sets = (this.desc.sets ?? []).map((s) => {
            const ns = new Set(s);
            ns.init()
            ns.mesh.position.z = s.zIndex ?? DEFAULT_SET_Z;
            return ns;
        });
    }

    createOrbes() {
        this.orbes = this.desc.orbes.map((o) => {
            const n = new Orbe(o);
            n.init();
            return n;
        });
    }

    createPlatforms() {
        this.platforms = this.desc.platforms.map((p) => {
            const n = p.type === 'moving' ? new MovingPlatform(p) : new Sprite(p);
            n.init();
            return n;
        });
    }

    getPlatforms(): (Sprite | MovingPlatform)[] {
        return this.platforms
            .filter((p) => p.visible);
    }

    createDoors() {
        this.entryDoor = new Door(this.desc.entry);
        this.exitDoor = new Door(this.desc.exit);
        this.entryDoor.init();
        this.exitDoor.init()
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
        [...this.platforms, ...this.orbes, this.entryDoor, this.exitDoor, ...this.sets].forEach((s) => s?.dispose());
        this.sets = [];
        this.platforms = [];
        this.orbes = [];
    }

    update() {
        this.platforms.forEach((p) => p.update());
        this.orbes.forEach((o) => o?.update());
    }
}
