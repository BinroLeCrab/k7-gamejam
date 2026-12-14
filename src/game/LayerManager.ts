import { K7 } from "../constant/K7";
import { EventEmitter } from "../utils/EventEmitter";
import inputManager from "./InputManager";

export default class LayerManager extends EventEmitter {

    currentLayer: number | null;
    savedLayer: number | null;

    constructor() {
        super();
        this.currentLayer = null;
        this.savedLayer = null;
        this.setupEventListeners();
    }

    setupEventListeners() {
        document.addEventListener("keydown", (event) => {
            if (event.key === "ArrowRight") {
                this.nextLayer();
            }
            else if (event.key === "ArrowLeft") {
                this.previousLayer();
            }
        });

        inputManager.on("save-color", () => {
            this.saveCurrentLayer();
        });
    }

    setLayer(layerIndex: number) {
        this.currentLayer = layerIndex;
        // if (this.currentLayer !== null) {
        //     console.log(K7[this.currentLayer]);
        // }
        this.trigger("layer-changed", [this.currentLayer, this.savedLayer]);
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
        // if (this.savedLayer !== null) {
        //     console.log(`Current layer saved: ${K7[this.savedLayer]}`);
        // }
    }

    reset() {
        this.currentLayer = null;
        this.savedLayer = null;
        this.trigger("layer-changed", [this.currentLayer, this.savedLayer]);
    }

    resetCurrentLayer() {
        this.currentLayer = null;
        this.trigger("layer-changed", [this.currentLayer, this.savedLayer]);
    }

    resetSavedLayer() {
        this.savedLayer = null;
    }
};