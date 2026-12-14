import { LevelDesc } from '../types';

export const level1Desc: LevelDesc = {
    platforms: [
        {
            position: { x: -2, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 3.png',
            color: 'red',
        },
        {
            position: { x: 2, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 4.png',
            color: 'red',
        },
        {
            position: { x: 0, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 7.png',
            color: 'all',
        },
    ],
    entry: {
        position: { x: 0.5, y: -2 },
        type: 'entry',
        name: 'Rectangle 5.png',
        atlasName: 'testAtlas',
    },
    exit: {
        position: { x: -1, y: -2 },
        type: 'entry',
        name: 'Rectangle 5.png',
        atlasName: 'testAtlas',
    },
};
