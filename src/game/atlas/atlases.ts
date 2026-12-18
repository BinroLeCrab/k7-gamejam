import { testAtlas } from './imports/atlasDatas';
import { baluchonAtlas } from './imports/baluchonAtlas';
import { bgAtlas } from './imports/bgAtlas';
import { doorsAtlas } from './imports/doorsAtlas';
import { orbesAtlas } from './imports/orbesAtlas';
import { platformAtlas } from './imports/platformsAtlas';
import { yellowBgs } from './imports/yellow-bgs';
import { purpleBgs } from './imports/purple-bgs';
import { grayBgs } from './imports/gray-bgs';
import { blueBgs } from './imports/blue-bgs';
import { yellowCrystals } from './imports/yellow-crystals';
import { purpleCrystals } from './imports/purple-crystals';
import { grayCrystals } from './imports/gray-crystals';
import { blueCrystals } from './imports/blue-crystals';
import { AtlasResource } from './types';
import { newPlatformsAtlas } from './imports/newPlatformsAtlas';
import { groundAtlas } from './imports/groundAtlas';
import { tutoAtlas } from './imports/tutoAtlas';

const textures = (file: string) => `${import.meta.env.BASE_URL}textures/atlases/${file}`;

export const atlases: AtlasResource[] = [
    {
        name: 'testAtlas',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/export.png`,
        atlasData: testAtlas,
    },
    {
        name: 'platforms',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/platforms.png`,
        atlasData: platformAtlas,
    },
    {
        name: 'newPlatforms',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/new-platforms.png`,
        atlasData: newPlatformsAtlas,
    },
    {
        name: 'bg',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/bgs.png`,
        atlasData: bgAtlas,
    },
    {
        name: 'orbes',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/orbes.png`,
        atlasData: orbesAtlas,
    },
    {
        name: 'baluchon',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/baluchon.png`,
        atlasData: baluchonAtlas,
    },
    {
        name: 'doors',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/doors.png`,
        atlasData: doorsAtlas,
    },
    {
        name: 'bgs',
        resourcePath: textures('yellow.png'),
        atlasData: yellowBgs,
        variants: {
            yellow: { resourcePath: textures('yellow.png'), atlasData: yellowBgs },
            purple: { resourcePath: textures('purple.png'), atlasData: purpleBgs },
            gray: { resourcePath: textures('gray.png'), atlasData: grayBgs },
            blue: { resourcePath: textures('blue.png'), atlasData: blueBgs },
        },
    },
    {
        name: 'crystals',
        resourcePath: textures('purple-crystals.png'),
        atlasData: purpleCrystals,
        variants: {
            yellow: { resourcePath: textures('yellow-crystals.png'), atlasData: yellowCrystals },
            purple: { resourcePath: textures('purple-crystals.png'), atlasData: purpleCrystals },
            gray: { resourcePath: textures('gray-crystals.png'), atlasData: grayCrystals },
            blue: { resourcePath: textures('blue-crystals.png'), atlasData: blueCrystals },
        },
    },
    {
        name: 'ground',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/ground.png`,
        atlasData: groundAtlas,
    }, {
        name: 'tuto',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/tuto.png`,
        atlasData: tutoAtlas,
    },
];
