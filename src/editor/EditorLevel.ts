import EditorEntity, { EntityData, EntityKind, generateId } from './EditorEntity';
import { DEFAULT_SCALE, LevelDesc, PlatformDesc, SpriteDesc } from '../game/levels/types';
import type { K7Color } from '../constant/K7';

/** Le niveau en cours d'édition : ses objets et leur conversion vers/depuis LevelDesc. */
export default class EditorLevel {
    name: string;
    entities: EditorEntity[] = [];

    constructor(desc: LevelDesc) {
        this.name = desc.name;
        const toData = (s: SpriteDesc & { color?: K7Color } & Partial<PlatformDesc>): EntityData => ({
            id: s.id,
            spriteName: s.spriteName,
            atlasName: s.atlasName,
            position: { ...s.position },
            scale: s.scale ?? DEFAULT_SCALE,
            color: s.color ?? 'all',
            type: s.type,
            movement: s.movement,
        });
        if (desc.background) this.add('background', toData(desc.background));
        this.add('entry', toData(desc.entry));
        this.add('exit', toData(desc.exit));
        desc.platforms.forEach((p) => this.add('platform', toData(p)));
        desc.orbes.forEach((o) => this.add('orbe', toData(o)));
    }

    add(kind: EntityKind, data: EntityData) {
        const entity = new EditorEntity(kind, data);
        this.entities.push(entity);
        return entity;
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
     * Objet le plus en avant sous le point (orbes, puis portes, puis plateformes).
     * Le fond, qui couvre toute la vue, n'est attrapable que s'il est déjà sélectionné
     * (via le bouton « Fond ») : un clic dans le vide déplace donc toujours la vue.
     */
    pick(p: { x: number; y: number }, selected?: EditorEntity | null) {
        const priority: EntityKind[] = ['orbe', 'entry', 'exit', 'platform'];
        if (selected?.kind === 'background') priority.push('background');
        for (const kind of priority) {
            const hits = this.ofKind(kind).filter((e) => e.contains(p));
            if (hits.length) return hits[hits.length - 1];
        }
        return undefined;
    }

    newId(kind: EntityKind) {
        let id = generateId(kind);
        while (this.find(id)) id = generateId(kind);
        return id;
    }

    toDesc(): LevelDesc {
        const [entry] = this.ofKind('entry');
        const [exit] = this.ofKind('exit');
        const [background] = this.ofKind('background');
        return {
            name: this.name,
            background: background?.toDesc(),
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
