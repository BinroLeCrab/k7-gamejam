import { Vector2Like } from 'three/webgpu';

interface PlatformDesc {
    name: string;
    atlasName: string;
    position: Vector2Like;
}

interface DoorDesc {
    type: 'entry' | 'exit';
    position: 'top' | 'bottom' | 'left' | 'right';
}

export interface LevelDesc {
    platforms: PlatformDesc[];
    entry: DoorDesc;
    exit: DoorDesc;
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

