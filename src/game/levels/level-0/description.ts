import { LevelDesc } from '../types';

// Fichier généré par l'éditeur de niveaux (/editor).
const level: LevelDesc = {
    name: 'level-0',
    entry: {
        id: 'entry-sym151',
        spriteName: 'Rectangle 5.png',
        atlasName: 'testAtlas',
        position: { x: -2, y: 1 },
        scale: 1,
    },
    exit: {
        id: 'exit-bmzy8s',
        spriteName: 'Rectangle 5.png',
        atlasName: 'testAtlas',
        position: { x: -1, y: -2 },
        scale: 1,
    },
    platforms: [
        {
            id: 'platform-t8out6',
            spriteName: 'Rectangle 1.png',
            atlasName: 'testAtlas',
            position: { x: -2, y: -1 },
            scale: 1,
            color: 'red',
        },
        {
            id: 'platform-rpsgrn',
            spriteName: 'Rectangle 1.png',
            atlasName: 'testAtlas',
            position: { x: 2, y: -1 },
            scale: 1,
            color: 'red',
        },
        {
            id: 'platform-gkzshc',
            spriteName: 'Rectangle 1.png',
            atlasName: 'testAtlas',
            position: { x: -3.75, y: -1 },
            scale: 1,
            color: 'red',
        },
    ],
    orbes: [
        {
            id: 'orbe-wu1kk1',
            spriteName: 'Rectangle 3.png',
            atlasName: 'testAtlas',
            position: { x: 0, y: 0.75 },
            scale: 1,
            color: 'red',
        },
        {
            id: 'orbe-fmrtfi',
            spriteName: 'Rectangle 3.png',
            atlasName: 'testAtlas',
            position: { x: 3, y: 0.5 },
            scale: 1,
            color: 'green',
        },
    ],
};

export default level;
