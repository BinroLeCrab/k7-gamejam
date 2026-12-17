import { AtlasData } from '../types';

//all atlases imported that need to be loaded;

export const groundAtlas: AtlasData = {
    frames: [
        {
            filename: "ground_bottom.png",
            frame: {
                x: 9,
                y: 9,
                w: 1000,
                h: 1031
            },
            rotated: false,
            trimmed: false,
            spriteSourceSize: {
                x: 0,
                y: 0,
                w: 1000,
                h: 1031
            },
            sourceSize: {
                w: 1000,
                h: 1031
            }
        },
        {
            filename: "ground_left.png",
            frame: {
                x: 2029,
                y: 1019,
                w: 1029,
                h: 1000
            },
            rotated: false,
            trimmed: true,
            spriteSourceSize: {
                x: 0,
                y: 0,
                w: 1029,
                h: 1000
            },
            sourceSize: {
                w: 1031,
                h: 1000
            }
        },
        {
            filename: "ground_right.png",
            frame: {
                x: 2029,
                y: 9,
                w: 1030,
                h: 1000
            },
            rotated: false,
            trimmed: true,
            spriteSourceSize: {
                x: 1,
                y: 0,
                w: 1030,
                h: 1000
            },
            sourceSize: {
                w: 1031,
                h: 1000
            }
        },
        {
            filename: "ground_top.png",
            frame: {
                x: 1019,
                y: 9,
                w: 1000,
                h: 1031
            },
            rotated: false,
            trimmed: false,
            spriteSourceSize: {
                x: 0,
                y: 0,
                w: 1000,
                h: 1031
            },
            sourceSize: {
                w: 1000,
                h: 1031
            }
        }
    ],
    meta: {
        app: "https://www.codeandweb.com/texturepacker",
        version: "1.0",
        image: "ground.png",
        format: "RGBA8888",
        size: {
            w: 3068,
            h: 2028
        },
        scale: "1",
        smartupdate: "$TexturePacker:SmartUpdate:2d071536e11f74415d468f0b125ef754:92d7d3d4f0f0a268559041f30f6b4bf7:40ddaf21241445873d2f4654d8101f43$"
    }
}