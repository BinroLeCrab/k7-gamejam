import * as THREE from 'three/webgpu';

/**
 * Texture de bruit de Perlin fractal qui se répète sans couture (RepeatWrapping), générée une fois sur le CPU.
 * Une lecture de texture remplace le calcul du bruit dans le shader, pour chaque pixel de chaque décor.
 *
 * Valeurs comparables à mx_fractal_noise_float(p, octaves).mul(0.5).add(0.5) :
 * octaves de fréquence ×2 et d'amplitude ×0.5, ramenées dans [0, 1].
 *
 * @param size taille de la texture en pixels
 * @param period nombre de cellules du réseau sur la largeur de la texture à la première octave
 */
export function createTileableNoiseTexture(size = 256, period = 4, octaves = 4, seed = 1) {
    const perm = permutation(seed);
    const data = new Uint8Array(size * size);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let value = 0;
            let amplitude = 1;
            let cells = period;
            for (let o = 0; o < octaves; o++) {
                value += perlin((x / size) * cells, (y / size) * cells, cells, perm) * amplitude;
                amplitude *= 0.5;
                cells *= 2;
            }
            data[y * size + x] = Math.round(THREE.MathUtils.clamp(value * 0.5 + 0.5, 0, 1) * 255);
        }
    }

    const tex = new THREE.DataTexture(data, size, size, THREE.RedFormat, THREE.UnsignedByteType);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
}

/** Permutation pseudo-aléatoire reproductible de 0..255. */
function permutation(seed: number) {
    const p = Array.from({ length: 256 }, (_, i) => i);
    let s = seed >>> 0 || 1;
    for (let i = 255; i > 0; i--) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const j = s % (i + 1);
        [p[i], p[j]] = [p[j], p[i]];
    }
    return p;
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Gradient parmi 8 directions unitaires, choisi par le hachage du coin. */
function grad(hash: number, x: number, y: number) {
    const angle = ((hash & 7) * Math.PI) / 4;
    return Math.cos(angle) * x + Math.sin(angle) * y;
}

/** Perlin 2D périodique : le réseau se répète tous les `period` cellules. Résultat environ dans [-0.7, 0.7]. */
function perlin(x: number, y: number, period: number, perm: number[]) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const hash = (i: number, j: number) => perm[(perm[((i % period) + period) % period & 255] + (((j % period) + period) % period)) & 255];

    const n00 = grad(hash(xi, yi), xf, yf);
    const n10 = grad(hash(xi + 1, yi), xf - 1, yf);
    const n01 = grad(hash(xi, yi + 1), xf, yf - 1);
    const n11 = grad(hash(xi + 1, yi + 1), xf - 1, yf - 1);
    const u = fade(xf);
    const v = fade(yf);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(n00, n10, u), THREE.MathUtils.lerp(n01, n11, u), v);
}
