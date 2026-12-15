// @ts-ignore
import { Axis } from "axis-api";

export class AlternativeController {

    controller: any;

    connected: boolean = false;

    constructor() {

        this.controller = Axis.getAlternativeController("k7-controller");
        // this.controller.connectHandler(3);

        console.log("AlternativeController initialized", this.controller);

        this.controller.addEventListener("connected", this.onConnected);
        this.controller.addEventListener("disconnected", this.onDisconnected);

        this.controller.addEventListener("message", this.onMessage);

    }

    onConnected = (e: any) => {
        // console.log(`${e.name} connected on slot ${e.slot}`)
        (document.getElementById("k7-status") as HTMLElement).textContent = `${e.name} connected on slot ${e.slot}`;
        this.connected = true;
    }

    onDisconnected = (e: any) => {
        // console.log(`${e.name} disconnected on slot ${e.slot}`)
        (document.getElementById("k7-status") as HTMLElement).textContent = `${e.name} disconnected on slot ${e.slot}`;
        this.connected = false;
    }

    onMessage = (e: any) => {
        console.log(`Message from ${e.name} on slot ${e.slot}:`, e.message);
        (document.getElementById("response") as HTMLElement).textContent = `${e.message}`;
    }

}