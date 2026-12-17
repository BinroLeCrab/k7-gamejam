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

    /** Charge l'image de base de chaque atlas. Les variantes de couleur se chargent à la demande (loadVariants). */
    async startLoading() {
        const promises = atlases.map(async (source) => {
            const file = await this.loadAtlasTexture(source.resourcePath);
            this.sourceLoaded(source, file);
        });

        await Promise.all(promises);
    }

    /**
     * Charge les variantes nommées pour chaque atlas qui les déclare (déjà chargées : rien à faire).
     * Une variante absente au moment du rendu n'est pas une erreur : le décor garde l'image de base de son atlas.
     */
    async loadVariants(names: Iterable<string>) {
        const wanted = new Set(names);
        const promises = atlases.flatMap((source) =>
            Object.entries(source.variants ?? {})
                .filter(([name]) => wanted.has(name) && !this.items[source.name]?.variants[name])
                .map(async ([name, { resourcePath }]) => {
                    const file = await this.loadAtlasTexture(resourcePath);
                    const item = this.items[source.name];
                    if (item) item.variants[name] = file;
                }),
        );
        await Promise.all(promises);
    }

    /** Textures déjà chargées des variantes nommées, tous atlas confondus. */
    getVariantTextures(names: Iterable<string>) {
        const wanted = new Set(names);
        return Object.values(this.items).flatMap((item) =>
            Object.entries(item.variants)
                .filter(([name]) => wanted.has(name))
                .map(([, texture]) => texture),
        );
    }

    /**
     * Libère la mémoire GPU des variantes qui ne sont pas dans `keep` (ex. celles du niveau précédent).
     * Les images qui servent aussi de base à un atlas restent chargées.
     */
    releaseVariantsExcept(keep: Iterable<string>) {
        const kept = new Set(keep);
        const basePaths = new Set(atlases.map((a) => a.resourcePath));
        const keptPaths = new Set(
            atlases.flatMap((a) =>
                Object.entries(a.variants ?? {})
                    .filter(([n]) => kept.has(n))
                    .map(([, v]) => v.resourcePath),
            ),
        );
        for (const source of atlases) {
            const item = this.items[source.name];
            if (!item) continue;
            for (const [name, { resourcePath: path }] of Object.entries(source.variants ?? {})) {
                const texture = item.variants[name];
                if (!texture || kept.has(name)) continue;
                delete item.variants[name];
                if (basePaths.has(path) || keptPaths.has(path)) continue;
                texture.dispose();
                this.atlasTextures.delete(path);
            }
        }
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

    sourceLoaded(source: AtlasResource, file: THREE.Texture) {
        // la base est aussi une variante quand son image en fait partie (ex. bgs : base = yellow)
        const variants = Object.fromEntries(
            Object.entries(source.variants ?? {})
                .filter(([, v]) => v.resourcePath === source.resourcePath)
                .map(([name]) => [name, file]),
        );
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

    /**
     * Frame `spriteName` dans le découpage de la variante, avec la taille de son image.
     * undefined si l'atlas n'a pas cette variante ou si la variante n'a pas de frame de ce nom.
     */
    getVariantFrame(atlasName: string, variant: string | undefined, spriteName: string) {
        const data = variant ? atlases.find((a) => a.name === atlasName)?.variants?.[variant]?.atlasData : undefined;
        const frame = data?.frames.find((f) => f.filename === spriteName);
        if (!data || !frame) {
            if (data && !this.missingFrames.has(`${variant}/${spriteName}`)) {
                this.missingFrames.add(`${variant}/${spriteName}`);
                console.warn(`Variante « ${variant} » de l'atlas « ${atlasName} » : pas de frame « ${spriteName} », image de base affichée.`);
            }
            return undefined;
        }
        return { frame, atlasSize: data.meta.size };
    }
    private missingFrames = new Set<string>();

    /** Noms des variantes de couleur déclarées, tous atlas confondus (chargées ou non). */
    get variantNames() {
        return [...new Set(atlases.flatMap((a) => Object.keys(a.variants ?? {})))];
    }

    getMetaDataFromAtlas(atlasName: string) {
        const atlas = this.items[atlasName];
        if (!atlas) throw new Error(`No atlas found with name : ${atlasName}`);
        return atlas.atlas.meta;
    }
}
