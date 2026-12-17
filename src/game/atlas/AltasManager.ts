import * as THREE from 'three/webgpu';

// import { EventEmitter } from './EventEmitter';
// import type { Source } from '../types/types';
import { DRACOLoader, type GLTF, GLTFLoader } from 'three/examples/jsm/Addons.js';
import { atlases } from './atlases';
import { AtlasData, AtlasResource } from './types';
import { EventEmitter } from '../../utils/EventEmitter';

export default class AtlasManager extends EventEmitter {
    declare items: { [key: string]: { texture: THREE.Texture; atlas: AtlasData; variants: Record<string, THREE.Texture> } };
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
            const variantEntries = Object.entries(source.variants ?? {});
            const [file, ...variantFiles] = await Promise.all(
                [source.resourcePath, ...variantEntries.map(([, path]) => path)].map((path) => this.loadAtlasTexture(path)),
            );
            const variants = Object.fromEntries(variantEntries.map(([name], i) => [name, variantFiles[i]]));
            this.sourceLoaded(source, file, variants);
        });

        await Promise.all(promises);
    }

    /** Images d'atlas : une image partagée (ex. base et variante identiques) n'est chargée qu'une fois. */
    private atlasTextures = new Map<string, Promise<THREE.Texture>>();

    private loadAtlasTexture(path: string) {
        let promise = this.atlasTextures.get(path);
        if (!promise) {
            promise = this.loaders.textureLoader!.loadAsync(path).then((file) => {
                file.colorSpace = THREE.SRGBColorSpace;
                return file;
            });
            this.atlasTextures.set(path, promise);
        }
        return promise;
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

    sourceLoaded(source: AtlasResource, file: THREE.Texture, variants: Record<string, THREE.Texture> = {}) {
        this.items[source.name] = { texture: file, atlas: source.atlasData, variants };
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
    /** Image d'une variante de couleur de l'atlas, ou undefined si l'atlas ne l'a pas. */
    getVariantTexture(atlasName: string, variant: string | undefined) {
        return variant ? this.items[atlasName]?.variants[variant] : undefined;
    }

    /** Noms des variantes de couleur, tous atlas confondus. */
    get variantNames() {
        const names = Object.values(this.items).flatMap((item) => Object.keys(item.variants));
        return [...new Set(names)];
    }

    getMetaDataFromAtlas(atlasName: string) {
        const atlas = this.items[atlasName];
        if (!atlas) throw new Error(`No atlas found with name : ${atlasName}`);
        return atlas.atlas.meta;
    }
}
