import EditorEntity, { EntityData, EntityKind, generateId } from './EditorEntity';
import { DEFAULT_SCALE, LevelDesc, PlatformDesc, SetVariants, SpriteDesc } from '../game/levels/types';
import type { K7Color } from '../constant/K7';

/** Le niveau en cours d'édition : ses objets et leur conversion vers/depuis LevelDesc. */
export default class EditorLevel {
    name: string;
    entities: EditorEntity[] = [];
    /** Variantes des décors par calque (voir LevelDesc.setVariants). */
    setVariants: SetVariants | undefined;

    constructor(desc: LevelDesc) {
        this.name = desc.name;
        this.setVariants = desc.setVariants ? { ...desc.setVariants } : undefined;
        const toData = (s: SpriteDesc & { color?: K7Color } & Partial<PlatformDesc>): EntityData => ({
            id: s.id,
            spriteName: s.spriteName,
            atlasName: s.atlasName,
            position: { ...s.position },
            scale: s.scale ?? DEFAULT_SCALE,
            color: s.color ?? 'all',
            type: s.type,
            movement: s.movement,
            zIndex: s.zIndex,
            bloomIntensity: s.bloomIntensity,
            group: s.group,
            hitbox: s.hitbox,
        });
        (desc.sets ?? []).forEach((s) => this.add('set', toData(s)));
        this.add('entry', toData(desc.entry));
        this.add('exit', toData(desc.exit));
        desc.platforms.forEach((p) => this.add('platform', toData(p)));
        desc.orbes.forEach((o) => this.add('orbe', toData(o)));
    }

    add(kind: EntityKind, data: EntityData) {
        const entity = new EditorEntity(kind, data, kind === 'set' ? this.setVariants : undefined);
        this.entities.push(entity);
        return entity;
    }

    /** Remplace la table de variantes et l'applique aux décors (sans animation, sur le calque `layer`). */
    updateSetVariants(variants: SetVariants | undefined, layer: K7Color) {
        this.setVariants = variants;
        this.ofKind('set').forEach((e) => e.setVariants(variants, layer));
    }

    remove(entity: EditorEntity) {
        const i = this.entities.indexOf(entity);
        if (i === -1) return;
        this.entities.splice(i, 1);
        entity.dispose();
    }

    find(id: string | null | undefined) {
        return id ? this.entities.find((e) => e.id === id) : undefined;
    }

    ofKind(kind: EntityKind) {
        return this.entities.filter((e) => e.kind === kind);
    }

    /**
     * Objet le plus en avant sous le point, dans l'ordre d'affichage :
     * décors de premier plan, orbes, portes, plateformes, puis décors d'arrière-plan (z le plus haut d'abord).
     * Avec `setsLocked`, les décors ne s'attrapent pas (sauf ceux déjà sélectionnés) :
     * un clic dans le vide déplace alors la vue même au-dessus d'un grand décor de fond.
     */
    pick(p: { x: number; y: number }, selected: EditorEntity[] = [], setsLocked = false) {
        const sets = this.ofKind('set')
            .filter((e) => !setsLocked || selected.includes(e))
            .filter((e) => e.contains(p))
            .sort((a, b) => b.z - a.z);
        const front = sets.find((e) => e.z > 0.02);
        if (front) return front;
        const priority: EntityKind[] = ['orbe', 'entry', 'exit', 'platform'];
        for (const kind of priority) {
            const hits = this.ofKind(kind).filter((e) => e.contains(p));
            if (hits.length) return hits[hits.length - 1];
        }
        return sets[0];
    }

    /** Objets du groupe `group`. */
    groupMembers(group: string) {
        return this.entities.filter((e) => e.group === group);
    }

    /** Défait les groupes réduits à un seul objet (après suppression, dégroupage partiel...). */
    cleanGroups() {
        const counts = new Map<string, number>();
        this.entities.forEach((e) => e.group && counts.set(e.group, (counts.get(e.group) ?? 0) + 1));
        this.entities.forEach((e) => e.group && counts.get(e.group)! < 2 && e.setGroup(undefined));
    }

    newGroupId() {
        let id = '';
        do id = `group-${Math.random().toString(36).slice(2, 8)}`;
        while (this.entities.some((e) => e.group === id));
        return id;
    }

    newId(kind: EntityKind) {
        let id = generateId(kind);
        while (this.find(id)) id = generateId(kind);
        return id;
    }

    toDesc(): LevelDesc {
        const [entry] = this.ofKind('entry');
        const [exit] = this.ofKind('exit');
        const sets = this.ofKind('set').map((e) => e.toDesc());
        return {
            name: this.name,
            setVariants: this.setVariants ? { ...this.setVariants } : undefined,
            sets: sets.length ? sets : undefined,
            entry: entry.toDesc(),
            exit: exit.toDesc(),
            platforms: this.ofKind('platform').map((e) => e.toDesc() as LevelDesc['platforms'][number]),
            orbes: this.ofKind('orbe').map((e) => e.toDesc() as LevelDesc['orbes'][number]),
        };
    }

    dispose() {
        this.entities.forEach((e) => e.dispose());
        this.entities = [];
    }

    /** Description d'un niveau neuf : une porte de chaque côté d'une plateforme. */
    static createEmptyDesc(name: string, atlasName: string, spriteName: string): LevelDesc {
        const base = (kind: EntityKind, x: number, y: number) => ({
            id: generateId(kind),
            atlasName,
            spriteName,
            position: { x, y },
            scale: DEFAULT_SCALE,
        });
        return {
            name,
            entry: base('entry', -2, 0.5),
            exit: base('exit', 2, 0.5),
            platforms: [{ ...base('platform', 0, -0.5), color: 'all', type: 'static' }],
            orbes: [],
        };
    }
}
