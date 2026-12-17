import {
	Camera,
	RenderPipeline,
	Scene,
	TextureNode,
	WebGPURenderer,
} from "three/webgpu";
import type { Pane } from "tweakpane";
import { diffuseColor, mrt, output, pass, uniform, vec4 } from "three/tsl";
import { bloom } from "three/examples/jsm/tsl/display/BloomNode.js";
import * as THREE from 'three/webgpu';
import { film } from 'three/examples/jsm/tsl/display/FilmNode.js';


export default class PostProcessing {
	pipeline: RenderPipeline;
	scenePass: ReturnType<typeof pass>;
	sceneOutput: TextureNode;
	declare bloomSettings: { strength: number; radius: number; threshold: number };
	declare bloomPass: ReturnType<typeof bloom>;
	declare filmSettings: { noiseIntensity: number; scanlineIntensity: number; scanlineCount: number };
  declare filmPass: ReturnType<typeof film>;
  declare mrtNode: THREE.MRTNode;


  constructor(renderer: WebGPURenderer,
    scene: Scene,
    camera: Camera,
    debuggerPane: Pane) {

      this.pipeline = new RenderPipeline(renderer);

  		this.scenePass = pass(scene, camera);
    this.createMrt();
    // Valeur par défaut (objets sans mrtNode) : pas de bloom. L'alpha du pixel sert au mélange :
    // un décor transparent devant un sprite ne doit effacer son bloom que là où il est opaque.
    this.addMrtOutputNode('bloomIntensity', vec4(0, 0, 0, diffuseColor.a));
    this.sceneOutput = this.scenePass.getTextureNode("output");

  		this.createBloomPass();
  		this.createFilmPass();
  		this.createDebugFolder(debuggerPane);

  		// Add another effect by creating a dedicated method:
  		// this.createCustomPass();

  		this.buildPipeline();
	}

	createBloomPass(): void {
		this.bloomSettings = {
			strength: 0.33,
			radius: 0,
			threshold: 0.6,
    };
		const bloomIntensity = this.scenePass.getTextureNode('bloomIntensity').r

		this.bloomPass = bloom(
			this.sceneOutput.mul(bloomIntensity),
			this.bloomSettings.strength,
			this.bloomSettings.radius,
			this.bloomSettings.threshold
		);
	}

	createFilmPass(): void {
		this.filmSettings = {
			noiseIntensity: 1.09,
			scanlineIntensity: 0.05,
			scanlineCount: 4096,
		};

		const filmIntensity = uniform(this.filmSettings.noiseIntensity);

		// le grain s'applique sur l'image finale (scène + bloom) : film() renvoie l'image bruitée, pas un calque à ajouter
		this.filmPass = film(
			this.sceneOutput.add(this.bloomPass),
			filmIntensity,
		);
  }

  addMrtOutputNode(name: string, node: THREE.Node) {
    if (!this.mrtNode) {
      throw new Error("mrt node has not been created ! Create render pipeline first before adding a MrtOutputNode.")
    }
    this.mrtNode.outputNodes = { ...this.mrtNode.outputNodes, [name]: node }
    // Seule la sortie « output » suit le blending du matériau par défaut : les autres sont en NoBlending
    // (le dernier objet dessiné écrase la valeur, même là où il est transparent).
    this.mrtNode.setBlendMode(name, new THREE.BlendMode(THREE.MaterialBlending));
    this.pipeline!.needsUpdate = true;
  }

  createMrt() {
    if (this.mrtNode) {
      return this.mrtNode;
    }
    const mrtNode = mrt({
      output
    })
    this.scenePass.setMRT(mrtNode)
    this.mrtNode = mrtNode;
    return this.mrtNode;
  }

	createDebugFolder(debuggerPane: Pane): void {
		const folder = debuggerPane.addFolder({ title: "Bloom" });
		folder.addBinding(this.bloomPass.strength, "value", {
			label: "Intensité",
			min: 0,
			max: 3,
			step: 0.01,
		});
		folder.addBinding(this.bloomPass.radius, "value", {
			label: "Rayon",
			min: 0,
			max: 1,
			step: 0.01,
		});
		folder.addBinding(this.bloomPass.threshold, "value", {
			label: "Seuil",
			min: 0,
			max: 1,
			step: 0.01,
		});
	}

	// Example of an additional post-processing pass:
	//
	// createCustomPass() {
	// 	this.customSettings = {
	// 		// Add the effect parameters here.
	// 	};
	//
	// 	this.customPass = customEffect(
	// 		this.sceneOutput,
	// 		// Pass the effect parameters here.
	// 	);
	// }

	buildPipeline(): void {
		// scène + bloom, puis grain (createFilmPass) : additionner film() à la scène la compterait deux fois
		this.pipeline.outputNode = this.filmPass;

		// Chain another pass after the bloom:
		// this.pipeline.outputNode = this.sceneOutput
		// 	.add(this.bloomPass)
		// 	.add(this.customPass);
	}

	render(): void {
		this.pipeline.render();
	}
}
