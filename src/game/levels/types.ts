import type { K7Color } from '../../constant/K7';

export interface Vec2 {
    x: number;
    y: number;
}

/**
 * Champs communs à tout élément affiché via un atlas.
 */
export interface SpriteDesc {
    /** Identifiant unique de l'objet dans le niveau (ex. 'orbe-k3f9a2'). */
    id: string;
    /** Nom de la frame (texture) dans l'atlas, ex. 'Rectangle 1.png'. Ce n'est pas le nom de l'objet. */
    spriteName: string;
    /** Nom de l'atlas qui contient la frame (voir atlas/atlases.ts). */
    atlasName: string;
    /** Position du centre du sprite, en unités monde. */
    position: Vec2;
    /** Échelle uniforme appliquée à la taille de la frame. 1 par défaut. */
    scale?: number;
}

export interface PlatformDesc extends SpriteDesc {
    color: K7Color;
    type?: 'static' | 'moving';
    direction?: "horizontal" | "vertical";
}

/** Porte d'entrée ou de sortie : toujours visible, pas de couleur. */
export interface DoorDesc extends SpriteDesc {}

export interface OrbeDesc extends SpriteDesc {
    color: K7Color;
}

export interface LevelDesc {
    /** Nom du niveau, identique au nom de son dossier dans src/game/levels/. */
    name: string;
    entry: DoorDesc;
    exit: DoorDesc;
    platforms: PlatformDesc[];
    orbes: OrbeDesc[];
}

export const DEFAULT_SCALE = 1;

export interface AABB {
    x: number;
    y: number;
    w: number;
    h: number;
}

export function overlaps(a: AABB, b: AABB): boolean {
    return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
}
