// @ts-ignore
import { Axis } from "axis-api";

export class AlternativeController {

    controller: any;

    constructor() {

        this.controller = Axis.getAlternativeController("k7-controller");

        console.log("AlternativeController initialized", this.controller);

        this.controller.addEventListener("connected", (e: any) => console.log(`${e.name} connected on slot ${e.slot}`));
        this.controller.addEventListener("disconnected", (e: any) => console.log(`${e.name} disconnected`));
    }

}