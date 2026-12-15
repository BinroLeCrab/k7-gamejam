import type { LevelDesc } from '../game/levels/types';

/** Client de l'API du plugin Vite (tools/levelEditorPlugin.js). */

export interface LevelListItem {
    name: string;
    /** false si le dossier existe mais que le niveau n'est pas dans levels.ts */
    listed: boolean;
}

export const LEVEL_NAME_RE = /^[a-z0-9][a-z0-9_-]*$/;

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
    const res = await fetch(`/__editor${url}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Erreur ${res.status}`);
    return data as T;
}

export const EditorApi = {
    async listLevels(): Promise<LevelListItem[]> {
        return (await request<{ levels: LevelListItem[] }>('GET', '/levels')).levels;
    },

    /** Charge la description d'un niveau directement depuis son module (sans cache). */
    async loadLevel(name: string): Promise<LevelDesc> {
        const url = `/src/game/levels/${encodeURIComponent(name)}/description.ts?t=${Date.now()}`;
        const mod = await import(/* @vite-ignore */ url);
        return mod.default as LevelDesc;
    },

    async saveLevel(desc: LevelDesc, create = false) {
        await request('PUT', `/levels/${encodeURIComponent(desc.name)}`, { desc, create });
    },

    async renameLevel(oldName: string, newName: string) {
        await request('POST', `/levels/${encodeURIComponent(oldName)}/rename`, { newName });
    },

    async setOrder(order: string[]) {
        await request('PUT', '/order', { order });
    },
};
