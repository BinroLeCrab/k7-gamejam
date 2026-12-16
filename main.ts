import WebGLApp from './src/webgl';
import './src/style/app.scss';
import Game from './src/game/Game';

// L'éditeur de niveaux est servi sur /editor, uniquement en dev (il écrit dans src/ via le plugin Vite).
const isEditor = import.meta.env.DEV && window.location.pathname.replace(/\/+$/, '') === '/editor';

export const webgl = new WebGLApp();
webgl.init(isEditor ? 'editor' : 'game');

// Accès depuis la console du navigateur en dev : window.webgl
if (import.meta.env.DEV) (window as any).webgl = webgl;

// Quand l'éditeur sauvegarde, les onglets du jeu se rechargent pour prendre le niveau à jour.
if (import.meta.hot && !isEditor) {
    import.meta.hot.on('level-editor:saved', () => window.location.reload());
}

