import { Vector2Like } from 'three/webgpu';
import type { K7Color } from '../../constant/K7';

interface PlatformDesc {
    name: string;
    atlasName: string;
    position: Vector2Like;
    color: K7Color;
    type?: 'static' | 'moving';
    direction?: "horizontal" | "vertical";
}

export interface DoorDesc {
    type: 'entry' | 'exit';
    name: string;
    atlasName: string;
    position: { x: number; y: number };
    color?: K7Color; // 'all' par défaut
}

export interface OrbeDesc {
    name: string;
    atlasName: string;
    position: Vector2Like;
    color: K7Color;
}

export interface LevelDesc {
    platforms: PlatformDesc[];
    entry: DoorDesc;
    exit: DoorDesc;
    orbes?: OrbeDesc[];
}

export interface AABB {
    x: number;
    y: number;
    w: number;
    h: number;
}

export function overlaps(a: AABB, b: AABB): boolean {
    return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
}

