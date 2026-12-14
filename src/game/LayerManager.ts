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

    updateUI() {
        const currentColorElement = document.getElementById("current-color");
        const savedColorElement = document.getElementById("save-color");

        if (currentColorElement) {
            currentColorElement.textContent = this.currentLayer !== null ? K7[this.currentLayer] : "";
        }

        if (savedColorElement) {
            savedColorElement.textContent = this.savedLayer !== null ? K7[this.savedLayer] : "";
        }
    }

    setupEventListeners() {
        // document.addEventListener("keydown", (event) => {
        //     if (event.key === "ArrowRight") {
        //         this.nextLayer();
        //     }
        //     else if (event.key === "ArrowLeft") {
        //         this.previousLayer();
        //     }
        // });

        inputManager.on("next-color", () => {
            this.nextLayer();
        });

        inputManager.on("previous-color", () => {
            this.previousLayer();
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