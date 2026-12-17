import { AABB, DEFAULT_SET_Z, LevelDesc } from './types';
import Sprite from '../objects/Sprite';
import Door from '../objects/Door';
import Orbe from '../objects/Orbe';
import MovingPlatform from '../objects/MovingPlatform';
import Set from '../objects/Set';

/** Rectangle que la caméra ne doit pas dépasser (en unités monde). */
export type LevelLimits = {
    left: number;
    right: number;
    top: number;
    bottom: number;
};

export default class Level {
    desc: LevelDesc;
    platforms: (Sprite | MovingPlatform)[] = [];
    sets: Set[] = [];
    orbes: Orbe[] = [];
    declare entryDoor: Door;
    declare exitDoor: Door;
    levelLimits: LevelLimits | undefined;

    constructor(desc: LevelDesc) {
        this.desc = desc;
    }

    /** Variantes d'atlas utilisées par les décors du niveau (à charger avant createLevel). */
    get variantNames() {
        return Object.values(this.desc.setVariants ?? {}).filter((v): v is string => !!v);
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

    /**
     * Limites de la caméra : le rectangle qui englobe tous les décors (le bord gauche du décor le plus à gauche, etc.).
     * Sans décor, pas de limites : la caméra suit librement le personnage.
     */
    setLevelLimits() {
        if (this.sets.length === 0) {
            this.levelLimits = undefined;
            return;
        }
        const limits = { left: Infinity, right: -Infinity, top: -Infinity, bottom: Infinity };
        this.sets.forEach((set) => {
            const { x, y, w, h } = set.getTransform();
            limits.left = Math.min(limits.left, x - w / 2);
            limits.right = Math.max(limits.right, x + w / 2);
            limits.top = Math.max(limits.top, y + h / 2);
            limits.bottom = Math.min(limits.bottom, y - h / 2);
        });
        this.levelLimits = limits;
    }

    createSets() {
        this.sets = (this.desc.sets ?? []).map((s) => {
            const ns = new Set(s, this.desc.setVariants);
            ns.init();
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
        return this.platforms.filter((p) => p.visible);
    }

    createDoors() {
        this.entryDoor = new Door(this.desc.entry);
        this.exitDoor = new Door(this.desc.exit);
        this.entryDoor.init();
        this.exitDoor.init();
    }

    getPlatformTransforms(): AABB[] {
        return this.platforms.filter((p) => p.visible).map((p) => p.getTransform());
    }

    getExitDoorTransform(): AABB {
        return this.exitDoor.getTransform();
    }

    getOrbes(): Orbe[] {
        return this.orbes.filter((o) => o.visible);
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
        this.levelLimits = undefined;
    }

    update() {
        this.platforms.forEach((p) => p.update());
        this.orbes.forEach((o) => o?.update());
    }
}
