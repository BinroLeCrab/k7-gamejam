interface metaData {
    app: string;
    version: string;
    image: string;
    format: string;
    size: {
        w: number;
        h: number;
    };
    scale: string;
    smartupdate: string;
}

export interface Frame {
    filename: string;
    frame: { x: number; y: number; w: number; h: number };
    rotated: boolean;
    trimmed: boolean;
    spriteSourceSize: { x: number; y: number; w: number; h: number };
    sourceSize: { w: number; h: number };
}

export interface AtlasData {
    frames: Frame[];
    meta: metaData;
}

export interface AtlasResource {
    name: string;
    resourcePath: string;
    atlasData: AtlasData;
    /**
     * Variantes de couleur de l'atlas : nom → image et son découpage.
     * Chaque variante a son propre export : les frames sont retrouvées par nom (filename),
     * leur position et leur rognage peuvent différer de l'atlas de base.
     */
    variants?: Record<string, AtlasVariant>;
}

export interface AtlasVariant {
    resourcePath: string;
    atlasData: AtlasData;
}
