import { level0Desc } from './0/description';
import Level from './Level';

export class LevelManager {
    declare currentLevel: Level;

    constructor() {
        this.createLevels();
    }

    createLevels() {
        this.currentLevel = new Level(level0Desc);
    }
}
