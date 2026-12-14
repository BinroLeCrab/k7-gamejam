import { Vector2Like } from 'three';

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
