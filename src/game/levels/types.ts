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
    /**
     * Profondeur (coordonnée z) : utilisée par les décors (sets).
     * Négatif : derrière les plateformes (z = 0) ; positif : devant. Doit rester sous la caméra (z = 5).
     */
    zIndex?: number;
}

export type PlatformType = 'static' | 'moving';

/** Trajet d'une plateforme mobile. */
export interface PlatformMovement {
    /**
     * Points du trajet, relatifs à `position` (le départ). Au moins un point.
     * Ex. [{ x: 3, y: 0 }] : va-et-vient horizontal de 3 unités.
     */
    path: Vec2[];
    /** Vitesse moyenne, en unités monde par seconde. */
    speed: number;
    /** Attente avant le premier départ, en secondes. */
    delay: number;
    /** Pause à chaque point du trajet, en secondes. */
    pause: number;
    /** 'pingpong' : aller-retour sur le trajet ; 'loop' : revient directement au départ puis recommence. */
    mode: 'pingpong' | 'loop';
    /** 'inOut' : accélère puis ralentit sur chaque segment ; 'linear' : vitesse constante. */
    ease: 'linear' | 'inOut';
}

export const DEFAULT_MOVEMENT: PlatformMovement = {
    path: [{ x: 3, y: 0 }],
    speed: 0.7,
    delay: 0,
    pause: 0,
    mode: 'pingpong',
    ease: 'inOut',
};

export interface PlatformDesc extends SpriteDesc {
    color: K7Color;
    /** 'static' par défaut. */
    type?: PlatformType;
    /** Requis quand type === 'moving'. */
    movement?: PlatformMovement;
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
    /** Décors : sprites sans collision, placés en profondeur via zIndex. */
    sets?: SpriteDesc[];
}

/** Profondeur par défaut d'un décor : derrière les plateformes. */
export const DEFAULT_SET_Z = -1;
/** Bornes du zIndex d'un décor (la caméra est en z = 5, near = 0.1). */
export const SET_Z_MIN = -50;
export const SET_Z_MAX = 4;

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
