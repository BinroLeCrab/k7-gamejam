import type { PlatformMovement, Vec2 } from '../levels/types';

/**
 * Calcul du déplacement d'une plateforme mobile.
 * Fonction pure du temps écoulé : utilisée par le jeu (MovingPlatform) et par l'aperçu de l'éditeur.
 */

interface Segment {
    from: Vec2;
    to: Vec2;
    /** durée du trajet sur le segment (s) */
    travel: number;
}

export interface Route {
    segments: Segment[];
    /** durée d'un cycle complet, pauses comprises (s) */
    cycle: number;
    start: Vec2;
}

/** Points absolus du trajet : le départ puis chaque point relatif. */
export function routePoints(start: Vec2, movement: PlatformMovement): Vec2[] {
    return [start, ...movement.path.map((p) => ({ x: start.x + p.x, y: start.y + p.y }))];
}

export function createRoute(start: Vec2, movement: PlatformMovement): Route {
    const points = routePoints(start, movement);
    // pingpong : 0 → 1 → … → n → … → 1 → 0 ; loop : 0 → 1 → … → n → 0
    const order =
        movement.mode === 'pingpong'
            ? [...points, ...points.slice(1, -1).reverse()]
            : points;

    const segments: Segment[] = [];
    if (points.length > 1 && movement.speed > 0) {
        for (let i = 0; i < order.length; i++) {
            const from = order[i];
            const to = order[(i + 1) % order.length];
            const length = Math.hypot(to.x - from.x, to.y - from.y);
            if (length === 0) continue;
            segments.push({ from, to, travel: length / movement.speed });
        }
    }
    const pause = Math.max(0, movement.pause);
    const cycle = segments.reduce((sum, s) => sum + s.travel + pause, 0);
    return { segments, cycle, start };
}

/** Easing power1.inOut (identique à GSAP). */
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Position de la plateforme après `time` secondes. */
export function sampleRoute(route: Route, movement: PlatformMovement, time: number): Vec2 {
    if (route.segments.length === 0 || route.cycle <= 0) return { ...route.start };
    let t = time - Math.max(0, movement.delay);
    if (t <= 0) return { ...route.start };
    t %= route.cycle;

    const pause = Math.max(0, movement.pause);
    for (const segment of route.segments) {
        // pause au point de départ du segment
        if (t < pause) return { ...segment.from };
        t -= pause;
        if (t < segment.travel) {
            const linear = t / segment.travel;
            const k = movement.ease === 'inOut' ? easeInOut(linear) : linear;
            return {
                x: segment.from.x + (segment.to.x - segment.from.x) * k,
                y: segment.from.y + (segment.to.y - segment.from.y) * k,
            };
        }
        t -= segment.travel;
    }
    return { ...route.start };
}
