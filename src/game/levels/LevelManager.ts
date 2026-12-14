import { level0Desc } from './0/description';
import { level1Desc } from './1/description';
import Level from './Level';

export class LevelManager {
    declare currentLevel: Level;
    levels: Level[] = []

    constructor() {
        this.createLevels();
    }

    createLevels() {
        this.currentLevel = new Level(level1Desc);
    }
}
