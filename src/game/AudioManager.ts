// @ts-ignore
import { Howl, Howler } from 'howler';


export default class AudioManager {
    static instance: AudioManager | null = null;
    private mixVolume: { [key: string]: number } = {
        'interface': 0.5,
        'music': 0.7,
        'character': 1,
        'interaction': 1,
    }

    audioLibrairy: { [key: string]: Howl } = {};

    constructor() {
        if (AudioManager.instance) {
            throw new Error("AudioManager instance already exists.");
        }
        AudioManager.instance = this;

        this.loadAudio();

    }

    loadAudio() {
        this.audioLibrairy['jump'] = new Howl({
            src: ['./sounds/bipbip.mp3'],
            volume: this.mixVolume['character'],
        });

        this.audioLibrairy['click'] = new Howl({
            src: ['./sounds/click.mp3'],
            volume: this.mixVolume['interface'],
        });
    }

    playSound(soundName: string) {
        const sound = this.audioLibrairy[soundName];
        if (sound) {
            sound.play();
        } else {
            console.warn(`Sound ${soundName} not found in audio library.`);
        }
    }
}