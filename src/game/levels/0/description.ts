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
    orbes: [
        {
            position: { x: 0, y: 0.5 },
            atlasName: 'testAtlas',
            name: 'Rectangle 3.png',
            color: 'red',
        },
        {
            position: { x: 3, y: 0.5 },
            atlasName: 'testAtlas',
            name: 'Rectangle 3.png',
            color: 'green',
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
