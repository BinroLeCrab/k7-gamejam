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
            position: { x: 4, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 1.png',
            color: 'red',
            type: 'moving',
            direction: 'vertical',
        },
        {
            position: { x: 6, y: -1 },
            atlasName: 'testAtlas',
            name: 'Rectangle 1.png',
            color: 'red',
            type: 'moving',
            direction: 'horizontal',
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
        position: { x: -2, y: 1 },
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
