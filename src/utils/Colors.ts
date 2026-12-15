export function hueFromRgb(r: number, g: number, b: number): number {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;

    // Gris : aucune teinte définie. 0° est une convention possible.
    if (delta === 0) return 0;

    let hue;
    if (max === r) {
        hue = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
        hue = 60 * ((b - r) / delta + 2);
    } else {
        hue = 60 * ((r - g) / delta + 4);
    }

    return (hue + 360) % 360;
}

const hue = hueFromRgb(167, 144, 144);
const couleurDeHue = `hsl(${hue}, 100%, 50%)`;