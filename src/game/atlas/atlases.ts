import { testAtlas } from './imports/atlasDatas';
import { baluchonAtlas } from './imports/baluchonAtlas';
import { bgAtlas } from './imports/bgAtlas';
import { doorAtlas } from './imports/doorAtlas';
import { crystals } from './imports/crystals';
import { orbesAtlas } from './imports/orbesAtlas';
import { platformAtlas } from './imports/platformsAtlas';
import { yellowBgs } from './imports/yellow-bgs';
import { AtlasResource } from './types';

//resourcePath,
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
        name: 'door',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/door.png`,
        atlasData: doorAtlas,
    },
    {
        name: 'bgs',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/yellow.png`,
        atlasData: yellowBgs,
        variants: {
            yellow: `${import.meta.env.BASE_URL}textures/atlases/yellow.png`,
            purple: `${import.meta.env.BASE_URL}textures/atlases/purple.png`,
            gray: `${import.meta.env.BASE_URL}textures/atlases/gray.png`,
            blue: `${import.meta.env.BASE_URL}textures/atlases/blue.png`,
        },
    }, {
        name: 'crystals',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/purple-crystals.png`,
        atlasData: crystals,
        variants: {
            yellow: `${import.meta.env.BASE_URL}textures/atlases/yellow-crystals.png`,
            purple: `${import.meta.env.BASE_URL}textures/atlases/purple-crystals.png`,
            gray: `${import.meta.env.BASE_URL}textures/atlases/gray-crystals.png`,
            blue: `${import.meta.env.BASE_URL}textures/atlases/blue-crystals.png`,
        },
    },
];
