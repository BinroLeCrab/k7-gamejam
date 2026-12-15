import { defineConfig } from 'vite';
import path from 'path';
import { levelEditorPlugin } from './tools/levelEditorPlugin.js';

export default defineConfig({
    resolve: {
        alias: [{ find: '@', replacement: path.resolve(import.meta.dirname, './src') }],
    },
    // Éditeur de niveaux accessible sur /editor (dev uniquement)
    plugins: [levelEditorPlugin()],
});
