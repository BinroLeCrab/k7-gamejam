import { LevelDesc } from '../types';

export const level0Desc: LevelDesc = {
    platforms: [
        {
            position: { x: 0, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 1.png',
        },
        {
            position: { x: 2, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 1.png',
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
