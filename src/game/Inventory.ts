import Orbe from "./objects/Orbe";

export default class Inventory {
    orbes: Orbe[];
    ui: HTMLElement | null;

    constructor() {
        this.orbes = [];
        this.ui = document.querySelector(".ui-inventory__orbes");
        this.updateUI();
    }

    updateUI() {
        console.log("Updating inventory UI with orbes count:", this.orbes.length);
        const orbesCountElement = this.ui?.querySelector("#orbes-count");

        if (orbesCountElement) {
            orbesCountElement.textContent = this.orbes.length.toString();

            if (this.orbes.length <= 0) {
                console.log("No orbes left, adding 'no-orbes' class to UI.");
                this.ui?.classList.add("no-orbes");
            } else {
                console.log("Orbes available, removing 'no-orbes' class from UI.");
                this.ui?.classList.remove("no-orbes");
            }
        }
    }

    addOrbe(orbe: Orbe) {
        this.orbes.push(orbe);

        this.updateUI();
    }

    removeOrbe(orbe: Orbe) {
        this.orbes = this.orbes.filter(o => o.id !== orbe.id);

        this.updateUI();
    }

    hasOrbe(orbe: Orbe): boolean {
        return this.orbes.some(o => o.id === orbe.id);
    }

    reset() {
        this.orbes = [];
        this.updateUI();
    }
};