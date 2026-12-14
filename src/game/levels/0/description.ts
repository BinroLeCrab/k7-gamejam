import { LevelDesc } from '../types';

export const level0Desc: LevelDesc = {
    platforms: [
        {
            position: { x: 0, y: 0 },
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
