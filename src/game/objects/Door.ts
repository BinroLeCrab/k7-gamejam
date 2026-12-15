import Sprite from './Sprite';
import { DoorDesc } from '../levels/types';

/** Porte d'entrée ou de sortie : toujours visible, sans couleur. */
export default class Door extends Sprite {
    constructor(desc: DoorDesc, options: { alwaysVisible?: boolean } = {}) {
        super({ ...desc, ...options, color: 'all' });
    }
}
