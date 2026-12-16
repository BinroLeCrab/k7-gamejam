import Game from "../Game";
import inputManager from "../InputManager";

export class StartScreen {
    private startScreenElement: HTMLElement
    private startButton: HTMLButtonElement
    private isVisible: boolean = false;

    constructor() {
        this.startScreenElement = document.getElementById("start-screen") as HTMLElement;
        this.startButton = document.getElementById("start-button") as HTMLButtonElement;

        this.show();
        this.addEventListeners();
    }

    addEventListeners() {
        this.startButton.addEventListener("click", () => {
            Game.instance?.start();
            this.hide();
        });

        inputManager.on("enter", () => {
            if (!this.isVisible) return;

            Game.instance?.start();
            this.hide();
        });
    }
    show() {
        this.startScreenElement.classList.add("visible");
        this.isVisible = true;
    }

    hide() {
        this.startScreenElement.classList.remove("visible");
        this.isVisible = false;
    }

}