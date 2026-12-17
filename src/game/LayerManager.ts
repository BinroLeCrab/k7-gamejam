import { K7, K7Color, K7ColorStrict, K7Hues, k7ScreenColors } from "../constant/K7";
import { hueFromRgb } from "../utils/Colors";
import { EventEmitter } from "../utils/EventEmitter";
import AudioManager from "./AudioManager";
import Game from "./Game";
import inputManager from "./InputManager";

export default class LayerManager extends EventEmitter {

    currentLayer: number | null;
    savedLayer: number | null;

    currentHue: number | null = null;
    hueTolerance: number = 10; // Adjust this value to change the sensitivity of hue detection

    constructor() {
        super();
        this.currentLayer = null;
        this.savedLayer = null;
        this.setupEventListeners();
        this.updateUI();
    }

    gameIsPlaying(): boolean {
        return Game.instance?.isPlaying ?? false;
    }

    updateUI() {
        const colorWrapper = document.querySelector<HTMLElement>(".colors__wrapper");
        const cursorElement = document.querySelector<HTMLElement>(".colors__cursor");
        const colorsElements = document.querySelectorAll(".colors__color");

        if (!colorWrapper && !cursorElement && !colorsElements) {
            return;
        }

        if (this.currentLayer === null) {
            cursorElement?.classList.add("hide-cursor");
        } else {
            cursorElement?.classList.remove("hide-cursor");
            const currentColor = K7[this.currentLayer];
            const currentColorElement = document.querySelector(`.colors__color[data-color="${currentColor}"]`);
            const position = currentColorElement ? currentColorElement.getBoundingClientRect().left - colorWrapper!.getBoundingClientRect().left + currentColorElement.getBoundingClientRect().width / 2 : 0;
            cursorElement!.style.left = currentColorElement ? `${position}px` : "0px";
        }

        if (this.savedLayer === null) {
            colorsElements.forEach((colorElement) => {
                colorElement.classList.remove("saved");
            });
        } else {
            const savedColor = K7[this.savedLayer];
            colorsElements.forEach((colorElement) => {
                if (colorElement.getAttribute("data-color") === savedColor) {
                    colorElement.classList.add("saved");
                } else {
                    colorElement.classList.remove("saved");
                }
            });
        }

    }


    setupEventListeners() {

        inputManager.on("next-color", () => {
            this.nextLayer();
        });

        inputManager.on("previous-color", () => {
            this.previousLayer();
        });

        inputManager.on("save-color", () => {
            this.saveCurrentLayer();
        });

        inputManager.k7Controller.on("color-changed", this.changeColor);
    }

    changeColor = (r: number, g: number, b: number) => {

        if (!this.gameIsPlaying()) return;

        const hue = hueFromRgb(r, g, b);

        if (this.currentHue === hue && Math.abs(this.currentHue - hue) <= this.hueTolerance) return;

        this.currentHue = hue;

        const closestColor = this.getClosestK7Color(hue);

        if (closestColor !== null) {
            const layerIndex = K7.indexOf(closestColor);
            if (layerIndex !== -1) {
                if (this.currentLayer !== layerIndex) {
                    this.setLayer(layerIndex);
                    console.warn(`Detected color: ${closestColor} (Hue: ${hue})`);
                }
            }
        }

    }

    getClosestK7Color(hue: number): K7ColorStrict | null {
        let closestColor: K7ColorStrict | null = null;
        let smallestDifference = Infinity;

        for (const color of K7) {
            const colorHue = K7Hues[color];
            const difference = Math.abs(hue - colorHue);

            if (difference < smallestDifference) {
                smallestDifference = difference;
                closestColor = color;
            }
        }

        return closestColor;
    }

    setLayer(layerIndex: number) {
        this.currentLayer = layerIndex;
        // if (this.currentLayer !== null) {
        //     console.log(K7[this.currentLayer]);
        // }
        this.trigger("layer-changed", [this.currentLayer, this.savedLayer]);
        console.log(`Layer changed to: ${this.currentLayer !== null ? K7[this.currentLayer] : "none"}`);
        AudioManager.instance?.playSound('color_whoosh');
        this.updateUI();
    }

    nextLayer() {
        if (this.currentLayer === null) {
            this.setLayer(0);
        }
        else {
            this.setLayer((this.currentLayer + 1) % K7.length);
        }
    }

    previousLayer() {
        if (this.currentLayer === null) {
            this.setLayer(K7.length - 1);
        }
        else {
            this.setLayer((this.currentLayer - 1 + K7.length) % K7.length);
        }
    }

    saveCurrentLayer() {
        if (this.currentLayer === null) {
            console.warn("No current layer to save.");
            return;
        }
        this.savedLayer = this.currentLayer;
        AudioManager.instance?.playSound('click');
        this.trigger("layer-changed", [this.currentLayer, this.savedLayer]);
        this.updateUI();
    }

    reset() {
        this.currentLayer = null;
        this.savedLayer = null;
        this.trigger("layer-changed", [this.currentLayer, this.savedLayer]);
        this.updateUI();
    }

    resetCurrentLayer() {
        this.currentLayer = null;
        this.trigger("layer-changed", [this.currentLayer, this.savedLayer]);
        this.updateUI();
    }

    resetSavedLayer() {
        this.savedLayer = null;
        this.updateUI();
    }
};