import { testAtlas } from './imports/atlasDatas';
import { AtlasResource } from './types';

//resourcePath,
export const atlases: AtlasResource[] = [
    {
        name: 'testAtlas',
        resourcePath: `${import.meta.env.BASE_URL}textures/atlases/export.png`,
        atlasData: testAtlas,
    },
];
