// @ts-ignore
import { Axis } from "axis-api";
import { AxisController, GamepadController, KeyboardController } from "../constant/ControllerProfile";
import { EventEmitter } from "../utils/EventEmitter";
import { AlternativeController } from "./AlternativeController";
import Game from "./Game";

class InputManager extends EventEmitter {

    declare k7Controller: AlternativeController;
    gamepadEmulator: any;
    jumpButton: any;
    saveColorButton: any;
    cameraButton: any;
    nextColorButton: any;
    previousColorButton: any;
    jumpButtonPressed: boolean = false;
    previousJoystickPosition: { x: number } = { x: 0 };

    constructor() {
        super();
        this.setupInput();
        this.setupEventListeners();
    }

    gameIsPlaying(): boolean {
        return Game.instance?.isPlaying ?? false;
    }

    setupInput() {
        this.k7Controller = new AlternativeController();

        this.setupKeyboardInput();
        this.setupGamepadInput();

        this.jumpButton = Axis.buttonManager.getButton(AxisController.jump, 1);
        this.saveColorButton = Axis.buttonManager.getButton(AxisController.saveColor, 1);
        this.cameraButton = Axis.buttonManager.getButton(AxisController.camera, 1);

        this.previousColorButton = Axis.buttonManager.getButton("w", 1);
        this.nextColorButton = Axis.buttonManager.getButton("w", 2);

        this.lightsOn();
    }

    setupKeyboardInput() {
        Axis.registerKeys(KeyboardController.jump, AxisController.jump, 1); // Sauter
        Axis.registerKeys(KeyboardController.saveColor, AxisController.saveColor, 1); // Save color
        Axis.registerKeys(KeyboardController.camera, AxisController.camera, 1); // Camera
        // Axis.registerKeys("s", "s", 1); // keyboard key "s" to button "s" from group 1
        Axis.registerKeys("ArrowLeft", "w", 1); // keyboard key Space to button "w" from group 1
        Axis.registerKeys("ArrowRight", "w", 2); // keyboard key Space to button "e" from group 1
    }

    setupGamepadInput() {

        this.gamepadEmulator = Axis.createGamepadEmulator(0); // 0 is the gamepad index, usually the first gamepad connected to your computer

        Axis.registerGamepadEmulatorKeys(this.gamepadEmulator, GamepadController.jump, AxisController.jump, 1);
        Axis.registerGamepadEmulatorKeys(this.gamepadEmulator, GamepadController.saveColor, AxisController.saveColor, 1);
        Axis.registerGamepadEmulatorKeys(this.gamepadEmulator, GamepadController.camera, AxisController.camera, 1);

        Axis.joystick1.setGamepadEmulatorJoystick(this.gamepadEmulator, 0); // 0 is the joystick index of the gamepad, usually the one on the left side

        this.update();

    }

    lightsOn() {
        this.jumpButton.setLedColor("red");
        this.saveColorButton.setLedColor("red");
        this.cameraButton.setLedColor("red");
    }

    setupEventListeners() {

        this.jumpButton.addEventListener("keydown", () => {
            if (this.gameIsPlaying()) {
                this.jumpButtonPressed = true;
                this.trigger("jump");
            } else {
                this.trigger("enter");
            }
        });

        this.jumpButton.addEventListener("keyup", () => {

            if (this.gameIsPlaying()) {
                if (!this.jumpButtonPressed) {
                    return;
                }
                this.jumpButtonPressed = false;
                this.trigger("jump-released");
            };

        });

        this.saveColorButton.addEventListener("keydown", () => {
            if (this.gameIsPlaying()) {
                this.trigger("save-color");
            }
        });

        this.cameraButton.addEventListener("keydown", () => {
            if (this.gameIsPlaying()) {
                this.trigger("change-camera");
            }
        });

        this.nextColorButton.addEventListener("keydown", () => {
            // if (this.k7Controller.connected) {
            //     return;
            // }
            if (this.gameIsPlaying()) {
                this.trigger("next-color");
            }
        });

        this.previousColorButton.addEventListener("keydown", () => {
            // if (this.k7Controller.connected) {
            //     return;
            // }
            if (this.gameIsPlaying()) {
                this.trigger("previous-color");
            }
        });

        Axis.joystick1.addEventListener("joystick:move", (e: { position: { x: number } }) => {

            if (e.position.x !== 0) {
                this.trigger("joystick-move", [e.position.x]);

            } else if (this.previousJoystickPosition.x !== 0) {
                this.trigger("joystick-move", [e.position.x]);
                this.trigger("joystick-released");

            } else {
                return;
            }

            this.previousJoystickPosition.x = e.position.x;

        });

        Axis.joystick1.addEventListener("joystick:quickmove", (e: { direction: string }) => {

            if (e.direction === "left") {
                this.trigger("joystick-left");

            };
            if (e.direction === "right") {
                this.trigger("joystick-right");

            };
            if (e.direction === "up") {
                this.trigger("joystick-up");

            };
            if (e.direction === "down") {
                this.trigger("joystick-down");

            };

        });


    }

    update() {
        this.gamepadEmulator.update();

        requestAnimationFrame(this.update.bind(this));
    }

}

const inputManager = new InputManager();

export default inputManager;