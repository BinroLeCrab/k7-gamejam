import { LevelDesc } from '../types';

// Fichier généré par l'éditeur de niveaux (/editor).
const level: LevelDesc = {
    name: 'level-1',
    entry: {
        id: 'entry-oyj41u',
        spriteName: 'Rectangle 5.png',
        atlasName: 'testAtlas',
        position: { x: 0, y: 0 },
        scale: 1,
    },
    exit: {
        id: 'exit-ke4zkm',
        spriteName: 'Rectangle 5.png',
        atlasName: 'testAtlas',
        position: { x: 1.75, y: 0.25 },
        scale: 1,
    },
    platforms: [
        {
            id: 'platform-44z7bg',
            type: 'static',
            spriteName: 'plateforme.png',
            atlasName: 'platforms',
            position: { x: 0, y: -0.75 },
            scale: 3,
            color: 'violet',
        },
    ],
    orbes: [
        {
            id: 'orbe-aw3l9l',
            spriteName: 'Rectangle 3.png',
            atlasName: 'testAtlas',
            position: { x: 0, y: 0.75 },
            scale: 1,
            color: 'all',
        },
    ],
};

export default level;
