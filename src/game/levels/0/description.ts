import { LevelDesc } from '../types';

export const level0Desc: LevelDesc = {
    platforms: [
        {
            position: { x: -2, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 1.png',
            color: 'red',
        },
        {
            position: { x: 2, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 1.png',
            color: 'red',
        },
        {
            position: { x: 0, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 2.png',
            color: 'all',
        },
    ],
    entry: {
        position: 'left',
        type: 'entry',
    },
    exit: {
        position: 'left',
        type: 'entry',
    },
};
