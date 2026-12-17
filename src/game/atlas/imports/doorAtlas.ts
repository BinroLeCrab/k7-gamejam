import { AtlasData } from '../types';

//all atlases imported that need to be loaded;

export const doorAtlas: AtlasData = {
    frames: [
        {
            filename: "door_basic.png",
            frame: {
                x: 1,
                y: 1,
                w: 854,
                h: 1417
            },
            rotated: false,
            trimmed: true,
            spriteSourceSize: {
                x: 6,
                y: 10,
                w: 854,
                h: 1417
            },
            sourceSize: {
                w: 867,
                h: 1432
            }
        },
        {
            filename: "door_particle.png",
            frame: {
                x: 865,
                y: 1,
                w: 854,
                h: 1417
            },
            rotated: false,
            trimmed: true,
            spriteSourceSize: {
                x: 6,
                y: 10,
                w: 854,
                h: 1417
            },
            sourceSize: {
                w: 867,
                h: 1432
            }
        }
    ],
    meta: {
        app: "https://www.codeandweb.com/texturepacker",
        version: "1.0",
        image: "door.png",
        format: "RGBA8888",
        size: {
            w: 1720,
            h: 1419
        },
        scale: "1",
        smartupdate: "$TexturePacker:SmartUpdate:96cfd03d3643bb0a3eaa17730eec9bcb:31a0dd64ea31c73a789d57e1a281f967:2a34754d8ab80f40243b52c06ba4cba5$"
    }
}