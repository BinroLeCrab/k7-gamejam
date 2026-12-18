import { webgl } from "../../../main";
import AudioManager from "../AudioManager";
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
        this.changeKey();
    }

    addEventListeners() {
        this.startButton.addEventListener("click", () => {
            if (!this.isVisible) return;
            AudioManager.instance?.playSound('click');
            webgl.transitionObj.transitionIn(this.hideAndStart);
        });

        inputManager.on("enter", () => {
            if (!this.isVisible) return;
            AudioManager.instance?.playSound('click');
            webgl.transitionObj.transitionIn(this.hideAndStart);
        });
    }

    hideAndStart = () => {

        this.hide();
        Game.instance?.start();
        webgl.transitionObj.transitionOut();
    }

    changeKey() {
        this.startScreenElement.querySelector(".key")!.textContent = !Game.instance?.isAxisMachine() ? "Space" : "A";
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