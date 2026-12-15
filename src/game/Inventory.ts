import Orbe from "./objects/Orbe";

export default class Inventory {
    orbes: Orbe[];

    constructor() {
        this.orbes = [];
    }

    updateUI() {
        const orbesCountElement = document.getElementById("orbes-count");

        if (orbesCountElement) {
            orbesCountElement.textContent = this.orbes.length.toString();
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