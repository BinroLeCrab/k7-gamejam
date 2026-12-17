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

interface Frame {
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
     * Variantes de couleur de l'atlas : nom → image. Toutes les images ont exactement la même disposition
     * (même export, seule l'image change) : les frames de atlasData valent pour chacune.
     */
    variants?: Record<string, string>;
}
