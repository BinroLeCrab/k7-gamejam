import * as THREE from 'three/webgpu';

// import { EventEmitter } from './EventEmitter';
// import type { Source } from '../types/types';
import { DRACOLoader, type GLTF, GLTFLoader } from 'three/examples/jsm/Addons.js';
import { atlases } from './atlases';
import { AtlasData, AtlasResource } from './types';
import { EventEmitter } from '../../utils/EventEmitter';

export default class AtlasManager extends EventEmitter {
    declare items: { [key: string]: { texture: THREE.Texture; atlas: AtlasData } };
    declare toLoad: number;
    declare loaded: number;
    declare loaders: {
        textureLoader?: THREE.TextureLoader;
    };

    constructor() {
        super();
        // Options
        this.toLoad = atlases.length;
        this.loaded = 0;
        this.items = {};

        this.setLoaders();
    }

    setLoaders() {
        this.loaders = {};
        this.loaders.textureLoader = new THREE.TextureLoader();
    }

    async startLoading() {
        const promises = atlases.map(async (source) => {
            const file = await this.loaders.textureLoader?.loadAsync(source.resourcePath);
            file!.colorSpace = THREE.SRGBColorSpace
            this.sourceLoaded(source, file!);
        });

        await Promise.all(promises);
    }

    private textures = new Map<string, THREE.Texture>();

    /** Charge une texture hors atlas une seule fois (les appels suivants renvoient la même instance). */
    loadTexture(srcPath: string) {
        let file = this.textures.get(srcPath);
        if (!file) {
            file = this.loaders.textureLoader!.load(srcPath);
            this.textures.set(srcPath, file);
        }
        return file;
    }

    sourceLoaded(source: AtlasResource, file: THREE.Texture) {
        this.items[source.name] = { texture: file, atlas: source.atlasData };
        this.loaded++;

        if (this.loaded === this.toLoad) {
            this.trigger('ready');
        }
    }

    getObjectFromAtlas(atlasName: string, objName: string) {
        const atlas = this.items[atlasName];
        if (!atlas) throw new Error(`No atlas found with name : ${atlasName}`);
        const obj = atlas.atlas.frames.find((f) => f.filename === objName);
        if (!obj) console.error(`no frame named « ${objName} » in atlas « ${atlasName} »`);
        return obj;
    }
    getMetaDataFromAtlas(atlasName: string) {
        const atlas = this.items[atlasName];
        if (!atlas) throw new Error(`No atlas found with name : ${atlasName}`);
        return atlas.atlas.meta;
    }
}
