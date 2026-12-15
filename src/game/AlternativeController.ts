// @ts-ignore
import { Axis } from "axis-api";
import { EventEmitter } from "../utils/EventEmitter";

export class AlternativeController extends EventEmitter {

    controller: any;

    connected: boolean = false;

    previousColor: { R: number, G: number, B: number } | null = null;

    constructor() {
        super();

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

        if (e.data) {
            const data = e.data;
            // (document.getElementById("response") as HTMLElement).textContent = `${e.data["R"]}, ${e.data["G"]}, ${e.data["B"]}`;

            if (this.previousColor && this.previousColor.R === data["R"] && this.previousColor.G === data["G"] && this.previousColor.B === data["B"]) {
                return;
            }

            this.previousColor = { R: data["R"], G: data["G"], B: data["B"] };

            this.trigger("color-changed", [data["R"], data["G"], data["B"]]);

        }

    }

}