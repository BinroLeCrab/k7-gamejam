import { webgl } from "../../../main";
import Game from "../Game";
import inputManager from "../InputManager";

export class EndScreen {
    private endScreenElement: HTMLElement;
    private restartButton: HTMLButtonElement;
    private isVisible = false;

    constructor() {
        this.endScreenElement = document.getElementById("end-screen") as HTMLElement;
        this.restartButton = document.getElementById("restart-button") as HTMLButtonElement;

        this.addEventListeners();
    }

    private addEventListeners() {
        this.restartButton.addEventListener("click", () => {
            if (!this.isVisible) return;
            window.location.reload();
        });

        inputManager.on("enter", () => {
            if (!this.isVisible) return;
            window.location.reload();
        });
    }

    show() {
        const orbesCount = Game.instance?.playerController.inventory.orbes.length ?? 0;

        this.endScreenElement.querySelector("#end-orbes-count")!.textContent = orbesCount.toString();
        this.endScreenElement.classList.add("visible");
        this.isVisible = true;
    }
}
