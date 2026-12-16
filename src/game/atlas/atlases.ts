import { testAtlas } from './imports/atlasDatas';
import { baluchonAtlas } from './imports/baluchonAtlas';
import { bgAtlas } from './imports/bgAtlas';
import { orbesAtlas } from './imports/orbesAtlas';
import { platformAtlas } from './imports/platformsAtlas';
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
    }
];
