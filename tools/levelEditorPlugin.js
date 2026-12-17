// Plugin Vite (dev uniquement) : API de l'éditeur de niveaux.
// Lit et écrit les descriptions dans src/game/levels/<nom>/description.ts
// et régénère src/game/levels/levels.ts (l'ordre du tableau = l'ordre de jeu).
//
// Routes :
//   GET  /__editor/levels                 -> { levels: [{ name, listed }] }
//   PUT  /__editor/levels/:name           -> body { desc, create? } : écrit la description
//   POST /__editor/levels/:name/rename    -> body { newName } : renomme le dossier
//   PUT  /__editor/order                  -> body { order: string[] } : réordonne les niveaux

import fs from 'node:fs/promises';
import path from 'node:path';

const API = '/__editor';
const NAME_RE = /^[a-z0-9][a-z0-9_-]*$/;

export function levelEditorPlugin() {
    let levelsDir = '';
    let indexFile = '';
    /** Fichiers que l'on vient d'écrire : on coupe le HMR pour ne pas recharger l'éditeur. */
    const recentWrites = new Map();

    const markWrite = (file) => recentWrites.set(path.normalize(file), Date.now());
    const isRecentWrite = (file) => {
        const t = recentWrites.get(path.normalize(file));
        return t !== undefined && Date.now() - t < 2000;
    };

    async function readOrder() {
        let source = '';
        try {
            source = await fs.readFile(indexFile, 'utf8');
        } catch {
            return [];
        }
        return [...source.matchAll(/from '\.\/([^/']+)\/description'/g)].map((m) => m[1]);
    }

    async function listFolders() {
        const entries = await fs.readdir(levelsDir, { withFileTypes: true });
        const folders = [];
        for (const e of entries) {
            if (!e.isDirectory()) continue;
            try {
                await fs.access(path.join(levelsDir, e.name, 'description.ts'));
                folders.push(e.name);
            } catch {
                // dossier sans description : ignoré
            }
        }
        return folders;
    }

    async function writeIndex(order) {
        markWrite(indexFile);
        await fs.writeFile(indexFile, generateIndex(order));
    }

    async function writeDescription(name, desc) {
        const dir = path.join(levelsDir, name);
        await fs.mkdir(dir, { recursive: true });
        const file = path.join(dir, 'description.ts');
        markWrite(file);
        await fs.writeFile(file, generateDescription({ ...desc, name }));
    }

    async function exists(p) {
        try {
            await fs.access(p);
            return true;
        } catch {
            return false;
        }
    }

    async function handle(req, res, server) {
        const url = new URL(req.url, 'http://localhost');
        const parts = url.pathname.slice(API.length).split('/').filter(Boolean).map(decodeURIComponent);
        const body = req.method === 'GET' ? null : await readJson(req);

        // GET /levels
        if (req.method === 'GET' && parts.length === 1 && parts[0] === 'levels') {
            const order = await readOrder();
            const folders = await listFolders();
            const levels = [
                ...order.filter((n) => folders.includes(n)).map((name) => ({ name, listed: true })),
                ...folders.filter((n) => !order.includes(n)).map((name) => ({ name, listed: false })),
            ];
            return send(res, 200, { levels });
        }

        // PUT /levels/:name
        if (req.method === 'PUT' && parts.length === 2 && parts[0] === 'levels') {
            const name = parts[1];
            if (!NAME_RE.test(name)) return send(res, 400, { error: `Nom invalide : ${name}` });
            const dir = path.join(levelsDir, name);
            if (body?.create && (await exists(dir))) {
                return send(res, 409, { error: `Le niveau « ${name} » existe déjà.` });
            }
            const error = validateDesc(body?.desc);
            if (error) return send(res, 400, { error });
            await writeDescription(name, body.desc);
            const order = await readOrder();
            if (!order.includes(name)) await writeIndex([...order, name]);
            notify(server, name);
            return send(res, 200, { ok: true });
        }

        // POST /levels/:name/rename
        if (req.method === 'POST' && parts.length === 3 && parts[0] === 'levels' && parts[2] === 'rename') {
            const [, oldName] = parts;
            const newName = body?.newName;
            if (!NAME_RE.test(newName ?? '')) return send(res, 400, { error: `Nom invalide : ${newName}` });
            const from = path.join(levelsDir, oldName);
            const to = path.join(levelsDir, newName);
            if (!(await exists(from))) return send(res, 404, { error: `Niveau introuvable : ${oldName}` });
            if (await exists(to)) return send(res, 409, { error: `Le niveau « ${newName} » existe déjà.` });
            markWrite(path.join(from, 'description.ts'));
            markWrite(path.join(to, 'description.ts'));
            await fs.rename(from, to);
            // Met à jour le champ name dans la description
            const file = path.join(to, 'description.ts');
            const source = await fs.readFile(file, 'utf8');
            markWrite(file);
            await fs.writeFile(file, source.replace(/name: '[^']*'/, `name: '${newName}'`));
            const order = await readOrder();
            await writeIndex(order.includes(oldName) ? order.map((n) => (n === oldName ? newName : n)) : order);
            notify(server, newName);
            return send(res, 200, { ok: true });
        }

        // PUT /order
        if (req.method === 'PUT' && parts.length === 1 && parts[0] === 'order') {
            const order = body?.order;
            const folders = await listFolders();
            if (!Array.isArray(order) || order.some((n) => !folders.includes(n))) {
                return send(res, 400, { error: 'Ordre invalide.' });
            }
            await writeIndex(order);
            notify(server, null);
            return send(res, 200, { ok: true });
        }

        return send(res, 404, { error: 'Route inconnue.' });
    }

    return {
        name: 'k7-level-editor',
        apply: 'serve',

        configResolved(config) {
            levelsDir = path.resolve(config.root, 'src/game/levels');
            indexFile = path.join(levelsDir, 'levels.ts');
        },

        configureServer(server) {
            server.middlewares.use(API, (req, res) => {
                // `use(API, ...)` retire le préfixe : on le remet pour le parsing
                req.url = API + req.url;
                handle(req, res, server).catch((err) => {
                    console.error('[level-editor]', err);
                    send(res, 500, { error: String(err?.message ?? err) });
                });
            });
        },

        // Les fichiers écrits par l'éditeur ne déclenchent pas de rechargement :
        // l'éditeur garderait sinon son état. Le jeu est prévenu par l'événement 'level-editor:saved'.
        // `hotUpdate` reçoit aussi les créations / suppressions de fichiers (nouveau niveau, renommage).
        hotUpdate({ file }) {
            if (isRecentWrite(file)) return [];
        },
    };
}

function notify(server, name) {
    server.ws.send({ type: 'custom', event: 'level-editor:saved', data: { name } });
}

function send(res, status, data) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
}

function readJson(req) {
    return new Promise((resolve, reject) => {
        let raw = '';
        req.on('data', (chunk) => (raw += chunk));
        req.on('end', () => {
            if (!raw) return resolve(null);
            try {
                resolve(JSON.parse(raw));
            } catch (e) {
                reject(new Error('JSON invalide'));
            }
        });
        req.on('error', reject);
    });
}

function validateDesc(desc) {
    if (!desc || typeof desc !== 'object') return 'Description manquante.';
    const isSprite = (s) =>
        s &&
        typeof s.id === 'string' &&
        typeof s.spriteName === 'string' &&
        typeof s.atlasName === 'string' &&
        typeof s.position?.x === 'number' &&
        typeof s.position?.y === 'number';
    if (!isSprite(desc.entry)) return 'Porte d’entrée invalide.';
    const all = [desc.entry, desc.exit, ...(desc.platforms ?? []), ...(desc.orbes ?? []), ...(desc.sets ?? [])];
    const badBloom = all.find((s) => s?.bloomIntensity !== undefined && !(typeof s.bloomIntensity === 'number' && s.bloomIntensity >= 0));
    if (badBloom) return `${badBloom.id} : bloomIntensity doit être un nombre positif.`;
    const badGroup = all.find((s) => s?.group !== undefined && !(typeof s.group === 'string' && s.group));
    if (badGroup) return `${badGroup.id} : group doit être un texte non vide.`;
    const isHitbox = (h) =>
        h && ['x', 'y', 'w', 'h'].every((k) => typeof h[k] === 'number' && Number.isFinite(h[k])) && h.w > 0 && h.h > 0;
    const badHitbox = all.find((s) => s?.hitbox !== undefined && !isHitbox(s.hitbox));
    if (badHitbox) return `${badHitbox.id} : hitbox invalide (x, y, w, h numériques, w et h positifs).`;
    if (!isSprite(desc.exit)) return 'Porte de sortie invalide.';
    if (desc.sets !== undefined) {
        if (!Array.isArray(desc.sets) || !desc.sets.every(isSprite)) return 'Décors invalides.';
        const badZ = desc.sets.find((s) => s.zIndex !== undefined && !(typeof s.zIndex === 'number' && s.zIndex >= -50 && s.zIndex <= 4));
        if (badZ) return `Décor ${badZ.id} : zIndex hors limites (-50 à 4).`;
    }
    if (desc.setVariants !== undefined) {
        const v = desc.setVariants;
        if (!v || typeof v.neutral !== 'string' || !v.neutral) return 'Variantes des décors : la variante neutre est requise.';
        // les calques sont les couleurs K7 (src/constant/K7.ts) : on accepte toute clé, sans la coder ici
        const bad = Object.keys(v).find((k) => v[k] !== undefined && typeof v[k] !== 'string');
        if (bad) return `Variantes des décors : valeur invalide pour « ${bad} ».`;
    }
    if (!Array.isArray(desc.platforms) || !desc.platforms.every(isSprite)) return 'Plateformes invalides.';
    if (!Array.isArray(desc.orbes) || !desc.orbes.every(isSprite)) return 'Orbes invalides.';
    for (const p of desc.platforms) {
        if (p.type !== undefined && p.type !== 'static' && p.type !== 'moving') return `Type de plateforme inconnu : ${p.type}`;
        if (p.type === 'moving') {
            const m = p.movement;
            const isVec = (v) => typeof v?.x === 'number' && typeof v?.y === 'number';
            if (!m || !Array.isArray(m.path) || m.path.length === 0 || !m.path.every(isVec)) {
                return `Plateforme ${p.id} : trajet invalide (au moins un point).`;
            }
            if (!(m.speed > 0)) return `Plateforme ${p.id} : la vitesse doit être positive.`;
            if (!['pingpong', 'loop'].includes(m.mode)) return `Plateforme ${p.id} : mode inconnu.`;
            if (!['linear', 'inOut'].includes(m.ease)) return `Plateforme ${p.id} : easing inconnu.`;
        }
    }
    const ids = [desc.entry, desc.exit, ...desc.platforms, ...desc.orbes, ...(desc.sets ?? [])].map((s) => s.id);
    if (new Set(ids).size !== ids.length) return 'Des identifiants sont en double.';
    return null;
}

/* -------------------------------------------------------------------------- */
/*  Génération de code (style Prettier du projet : 4 espaces, quotes simples) */
/* -------------------------------------------------------------------------- */

const KEY_ORDER = [
    'name',
    'setVariants',
    'neutral',
    'purple',
    'yellow',
    'blue',
    'sets',
    'id',
    'type',
    'spriteName',
    'atlasName',
    'position',
    'scale',
    'zIndex',
    'color',
    'bloomIntensity',
    'hitbox',
    'group',
    'movement',
    'path',
    'speed',
    'delay',
    'pause',
    'mode',
    'ease',
    'entry',
    'exit',
    'platforms',
    'orbes',
];

export function generateDescription(desc) {
    const clean = {
        name: desc.name,
        setVariants: pickSetVariants(desc.setVariants),
        sets: desc.sets?.length ? desc.sets.map((s) => ({ ...pickSprite(s, false), zIndex: round(s.zIndex ?? -1) })) : undefined,
        entry: pickSprite(desc.entry, false),
        exit: pickSprite(desc.exit, false),
        platforms: desc.platforms.map(pickPlatform),
        orbes: desc.orbes.map((o) => pickSprite(o, true)),
    };
    return [
        `import { LevelDesc } from '../types';`,
        ``,
        `// Fichier généré par l'éditeur de niveaux (/editor).`,
        `const level: LevelDesc = ${toTs(clean, 0)};`,
        ``,
        `export default level;`,
        ``,
    ].join('\n');
}

function pickSetVariants(v) {
    if (!v?.neutral) return undefined;
    const out = { neutral: v.neutral };
    // une clé par couleur K7, quels que soient leurs noms (voir src/constant/K7.ts)
    Object.entries(v).forEach(([k, value]) => {
        if (k !== 'neutral' && typeof value === 'string' && value) out[k] = value;
    });
    return out;
}

function pickSprite(s, withColor) {
    const out = {
        id: s.id,
        spriteName: s.spriteName,
        atlasName: s.atlasName,
        position: { x: round(s.position.x), y: round(s.position.y) },
        scale: round(s.scale ?? 1),
    };
    // absent : valeur par défaut du type (1, ou 0 pour un décor)
    if (typeof s.bloomIntensity === 'number') out.bloomIntensity = round(s.bloomIntensity);
    if (withColor) out.color = s.color ?? 'all';
    if (s.hitbox) {
        const { x, y, w, h } = s.hitbox;
        out.hitbox = { x: round(x), y: round(y), w: round(w), h: round(h) };
    }
    if (typeof s.group === 'string' && s.group) out.group = s.group;
    return out;
}

function pickPlatform(p) {
    const out = { ...pickSprite(p, true), type: p.type === 'moving' ? 'moving' : 'static' };
    if (out.type === 'moving') {
        const m = p.movement;
        out.movement = {
            path: m.path.map((v) => ({ x: round(v.x), y: round(v.y) })),
            speed: round(m.speed),
            delay: round(m.delay ?? 0),
            pause: round(m.pause ?? 0),
            mode: m.mode ?? 'pingpong',
            ease: m.ease ?? 'inOut',
        };
    }
    return out;
}

const round = (n) => Math.round(n * 1000) / 1000;

export function generateIndex(order) {
    // 'level-0' -> level0Desc, 'forest_cave' -> forestCaveDesc
    const ident = (name) => {
        const camel = name.replace(/[-_]+([a-zA-Z0-9])/g, (_, c) => c.toUpperCase());
        return (/^\d/.test(camel) ? 'l' : '') + camel + 'Desc';
    };
    return [
        `// Fichier généré par l'éditeur de niveaux (/editor).`,
        `// L'ordre du tableau est l'ordre de jeu.`,
        `import { LevelDesc } from './types';`,
        ...order.map((n) => `import ${ident(n)} from './${n}/description';`),
        ``,
        `export const levels: LevelDesc[] = [${order.map(ident).join(', ')}];`,
        ``,
    ].join('\n');
}

function toTs(value, depth) {
    const pad = '    '.repeat(depth);
    const padIn = '    '.repeat(depth + 1);
    if (typeof value === 'string') return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (value === null || value === undefined) return 'undefined';
    if (Array.isArray(value)) {
        if (value.length === 0) return '[]';
        return `[\n${value.map((v) => padIn + toTs(v, depth + 1) + ',').join('\n')}\n${pad}]`;
    }
    const keys = Object.keys(value)
        .filter((k) => value[k] !== undefined)
        .sort((a, b) => keyRank(a) - keyRank(b));
    const fmtKey = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : toTs(k, 0));
    // Petit objet de primitives : sur une ligne, comme Prettier (ex. position)
    if (keys.every((k) => typeof value[k] !== 'object')) {
        const inline = `{ ${keys.map((k) => `${fmtKey(k)}: ${toTs(value[k], 0)}`).join(', ')} }`;
        if (inline.length <= 60) return inline;
    }
    return `{\n${keys.map((k) => `${padIn}${fmtKey(k)}: ${toTs(value[k], depth + 1)},`).join('\n')}\n${pad}}`;
}

function keyRank(k) {
    const i = KEY_ORDER.indexOf(k);
    return i === -1 ? KEY_ORDER.length : i;
}
