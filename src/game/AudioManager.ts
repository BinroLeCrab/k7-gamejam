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
            src: ['./sounds/baluchon_jump.mp3'],
            volume: this.mixVolume['character'],
        });

        this.audioLibrairy['ground-jump'] = new Howl({
            src: ['./sounds/ground_jump.mp3'],
            volume: this.mixVolume['character'],
        });

        this.audioLibrairy['click'] = new Howl({
            src: ['./sounds/click.mp3'],
            volume: this.mixVolume['interface'],
        });

        this.audioLibrairy['color_whoosh'] = new Howl({
            src: ['./sounds/baluchon_whoosh.mp3'],
            volume: this.mixVolume['interaction'],
        });

        this.audioLibrairy['music'] = new Howl({
            src: ['./sounds/baluchon_theme.mp3'],
            volume: this.mixVolume['music'],
            loop: true,
        });

        this.audioLibrairy['intro'] = new Howl({
            src: ['./sounds/baluchon_intro.mp3'],
            volume: this.mixVolume['music'],
            loop: true,
        });

        this.audioLibrairy['orbe_1'] = new Howl({
            src: ['./sounds/baluchon_orbe_1.mp3'],
            volume: this.mixVolume['interaction'],
        });

        this.audioLibrairy['orbe_2'] = new Howl({
            src: ['./sounds/baluchon_orbe_2.mp3'],
            volume: this.mixVolume['interaction'],
        });

        this.audioLibrairy['orbe_3'] = new Howl({
            src: ['./sounds/baluchon_orbe_3.mp3'],
            volume: this.mixVolume['interaction'],
        });

        this.audioLibrairy['orbe_4'] = new Howl({
            src: ['./sounds/baluchon_orbe_4.mp3'],
            volume: this.mixVolume['interaction'],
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

    stopSound(soundName: string) {
        const sound = this.audioLibrairy[soundName];
        if (sound) {
            sound.stop();
        } else {
            console.warn(`Sound ${soundName} not found in audio library.`);
        }
    }

    fadeInSound(soundName: string, duration: number) {
        const sound = this.audioLibrairy[soundName];
        if (sound) {
            sound.volume(0);
            sound.play();
            sound.fade(0, this.mixVolume['music'], duration);
        } else {
            console.warn(`Sound ${soundName} not found in audio library.`);
        }
    }

    fadeOutSound(soundName: string, duration: number) {
        const sound = this.audioLibrairy[soundName];
        if (sound) {
            sound.fade(sound.volume(), 0, duration);
            setTimeout(() => {
                sound.stop();
            }, duration * 1000);
        } else {
            console.warn(`Sound ${soundName} not found in audio library.`);
        }
    }

    fadeSoundToSound(fromSoundName: string, toSoundName: string, duration: number) {
        const fromSound = this.audioLibrairy[fromSoundName];
        const toSound = this.audioLibrairy[toSoundName];

        if (fromSound && toSound) {
            fromSound.fade(fromSound.volume(), 0, duration);
            toSound.volume(0);
            toSound.play();
            toSound.fade(0, this.mixVolume['music'], duration);
            setTimeout(() => {
                fromSound.stop();
            }, duration * 1000);
        } else {
            console.warn(`One or both sounds (${fromSoundName}, ${toSoundName}) not found in audio library.`);
        }
    }
}