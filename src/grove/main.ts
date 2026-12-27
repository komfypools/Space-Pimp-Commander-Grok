import "./style.css";
import {
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Scene,
  UniversalCamera,
  Vector3,
  WebGPUEngine,
} from "@babylonjs/core";
import { createHeroTree, createGroveTree } from "./procedural-tree";
import { createFungiCluster } from "./procedural-fungi";
import { createCrystalCluster } from "./procedural-crystals";
import { createGroveTerrain, scatterGroundCover } from "./terrain";
import { installGroveInteraction } from "./interaction";

const canvas = document.querySelector<HTMLCanvasElement>("#grove")!;
const statusEl = document.querySelector<HTMLElement>("#status")!;
const actionEl = document.querySelector<HTMLElement>("#action")!;
const backendEl = document.querySelector<HTMLElement>("#backend")!;

function setStatus(msg: string) {
  statusEl.textContent = msg;
}

async function createEngine() {
  if (navigator.gpu) {
    try {
      const wg = new WebGPUEngine(canvas, { antialias: true, adaptToDeviceRatio: true });
      await wg.initAsync();
      backendEl.textContent = "WebGPU";
      return wg;
    } catch (e) {
      console.warn("WebGPU failed", e);
    }
  }
  backendEl.textContent = "WebGL";
  return new Engine(canvas, true, { stencil: true, adaptToDeviceRatio: true });
}

async function main() {
  setStatus("Starting engine…");
  const engine = await createEngine();
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  engine.setHardwareScalingLevel(mobile ? 1.35 : 1.1);

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.22, 0.28, 0.36, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.008;
  scene.fogColor = new Color3(0.35, 0.42, 0.48);

  const camera = new UniversalCamera("cam", new Vector3(0, 6, -28), scene);
  camera.setTarget(new Vector3(0, 8, 8));
  camera.attachControl(canvas, true);
  camera.speed = 0.45;
  camera.minZ = 0.2;

  const hemi = new HemisphericLight("hemi", new Vector3(0.2, 1, 0.3), scene);
  hemi.intensity = 0.55;
  hemi.groundColor = new Color3(0.18, 0.16, 0.12);
  const sun = new DirectionalLight("sun", new Vector3(-0.35, -1, 0.25), scene);
  sun.position = new Vector3(40, 60, -20);
  sun.intensity = 1.55;

  setStatus("Sculpting terrain…");
  const terrain = createGroveTerrain(scene);
  scatterGroundCover(scene);

  setStatus("Growing hero tree…");
  const hero = createHeroTree(scene, new Vector3(0, 0, 6), 1.15);

  setStatus("Planting grove…");
  const ring: { x: number; z: number; s: number }[] = [
    { x: -18, z: 4, s: 0.7 },
    { x: 16, z: 8, s: 0.85 },
    { x: -12, z: 22, s: 0.6 },
    { x: 14, z: -8, s: 0.75 },
    { x: -22, z: -10, s: 0.55 },
    { x: 8, z: 28, s: 0.65 },
  ];
  for (const t of ring) createGroveTree(scene, new Vector3(t.x, 0, t.z), t.s);

  setStatus("Sprouting fungi…");
  createFungiCluster(scene, new Vector3(-6, 0, -2), 1);
  createFungiCluster(scene, new Vector3(7, 0, 3), 2);
  createFungiCluster(scene, new Vector3(-3, 0, 14), 3);

  setStatus("Growing crystals…");
  createCrystalCluster(scene, new Vector3(5, 0, -6), 1);
  createCrystalCluster(scene, new Vector3(-14, 0, 10), 2);
  createCrystalCluster(scene, new Vector3(12, 0, 16), 3);

  installGroveInteraction(scene, canvas, (msg) => {
    actionEl.textContent = msg;
  }, (x, z, r) => terrain.dig(x, z, r));

  // Pointer lock optional on click
  canvas.addEventListener("click", () => {
    if (document.pointerLockElement !== canvas) {
      try {
        canvas.requestPointerLock();
      } catch (_) {}
    }
  });

  engine.runRenderLoop(() => scene.render());
  window.addEventListener("resize", () => engine.resize());

  setStatus(
    `Grove ready · ${scene.meshes.length} meshes · click breakable parts (caps, branches, crystals) or terrain to dig`,
  );
  console.info("SPC Grove Showcase", {
    backend: backendEl.textContent,
    meshes: scene.meshes.length,
    heroBreakables: hero.breakable.length,
  });
}

main().catch((e) => {
  setStatus("Failed: " + (e?.message || e));
  console.error(e);
});
