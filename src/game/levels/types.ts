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
     * Profondeur (coordonnée z) : 0 par défaut, négatif derrière les plateformes, positif devant.
     * Doit rester sous la caméra (z = 5).
     */
    zIndex?: number;
    color?: K7Color
    /** Part du sprite envoyée au bloom : 0 = aucun bloom. Si absent : DEFAULT_BLOOM_INTENSITY (DEFAULT_SET_BLOOM_INTENSITY pour un décor). */
    bloomIntensity?: number
    /**
     * Zone de collision, relative au sprite : x / y = décalage du centre, w / h = taille, en fractions de la taille du sprite.
     * Absent : tout le sprite. Suit l'échelle de l'objet.
     */
    hitbox?: Hitbox
    /** Groupe dans l'éditeur (objets sélectionnés, déplacés et redimensionnés ensemble). Ignoré par le jeu. */
    group?: string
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
    /** 'static' par défaut. */
    type?: PlatformType;
    /** Requis quand type === 'moving'. */
    movement?: PlatformMovement;
}

/** Porte d'entrée ou de sortie : toujours visible, pas de couleur. */
export interface DoorDesc extends SpriteDesc { }

export interface OrbeDesc extends SpriteDesc {
}

/**
 * Variante d'atlas affichée par les décors selon le calque K7 actif (noms définis dans AtlasResource.variants).
 * Un décor dont l'atlas n'a pas la variante garde sa texture de base.
 */
export interface SetVariants {
    /** Sans calque actif, ou pour un calque sans variante propre. */
    neutral: string;
    purple?: string;
    yellow?: string;
    blue?: string;
}

export type SetVariantSlot = keyof SetVariants;
export const SET_VARIANT_SLOTS: SetVariantSlot[] = ['neutral', 'purple', 'yellow', 'blue'];

export interface LevelDesc {
    /** Nom du niveau, identique au nom de son dossier dans src/game/levels/. */
    name: string;
    entry: DoorDesc;
    exit: DoorDesc;
    platforms: PlatformDesc[];
    orbes: OrbeDesc[];
    /** Décors : sprites sans collision, placés en profondeur via zIndex. */
    sets?: SpriteDesc[];
    /** Variantes des décors par calque. Sans table, les décors gardent la texture de base de leur atlas. */
    setVariants?: SetVariants;
}

/** Profondeur par défaut d'un décor : derrière les plateformes. */
export const DEFAULT_SET_Z = -1;
/** Bornes du zIndex d'un décor (la caméra est en z = 5, near = 0.1). */
export const SET_Z_MIN = -50;
export const SET_Z_MAX = 4;

export const DEFAULT_SCALE = 1;

/** Bloom d'un sprite quand sa description n'en précise pas. */
export const DEFAULT_BLOOM_INTENSITY = 1;
/** Bloom d'un décor quand sa description n'en précise pas : aucun (un fond qui brille noierait la scène). */
export const DEFAULT_SET_BLOOM_INTENSITY = 0;
export const BLOOM_INTENSITY_MAX = 5;

/** Hitbox relative au sprite (voir SpriteDesc.hitbox). */
export interface Hitbox {
    x: number;
    y: number;
    w: number;
    h: number;
}

export const FULL_HITBOX: Hitbox = { x: 0, y: 0, w: 1, h: 1 };

export interface AABB {
    x: number;
    y: number;
    w: number;
    h: number;
}

export function overlaps(a: AABB, b: AABB): boolean {
    return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
}
