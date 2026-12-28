import "./style.css";
import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Mesh,
  Scene,
  ShadowGenerator,
  Vector3,
  WebGPUEngine,
} from "@babylonjs/core";
import { createEzTree, listEzPresets } from "./ezTreeToBabylon";
import { createGiantFungus } from "./procedural-giant-fungus";
import { createCrystalCluster } from "./procedural-crystals";
import { createGroveTerrain } from "./terrain";
import { installGroveInteraction } from "./interaction";

const canvas = document.querySelector<HTMLCanvasElement>("#grove")!;
const statusEl = document.querySelector<HTMLElement>("#status")!;
const actionEl = document.querySelector<HTMLElement>("#action")!;
const backendEl = document.querySelector<HTMLElement>("#backend")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const hudToggle = document.querySelector<HTMLButtonElement>("#hudToggle")!;
const hudShow = document.querySelector<HTMLButtonElement>("#hudShow")!;

function setStatus(msg: string) {
  statusEl.textContent = msg;
}

function setHudCollapsed(collapsed: boolean) {
  hud.classList.toggle("collapsed", collapsed);
  hud.hidden = collapsed;
  hudShow.hidden = !collapsed;
  try {
    localStorage.setItem("spc-grove-hud", collapsed ? "0" : "1");
  } catch (_) {}
}
hudToggle.addEventListener("click", (e) => {
  e.stopPropagation();
  setHudCollapsed(true);
});
hudShow.addEventListener("click", (e) => {
  e.stopPropagation();
  setHudCollapsed(false);
});
try {
  if (localStorage.getItem("spc-grove-hud") === "0") setHudCollapsed(true);
} catch (_) {}

async function createEngine() {
  if (navigator.gpu) {
    try {
      const wg = new WebGPUEngine(canvas, { antialias: true, adaptToDeviceRatio: true });
      await wg.initAsync();
      backendEl.textContent = "WebGPU";
      return wg as unknown as Engine;
    } catch (e) {
      console.warn("WebGPU failed", e);
    }
  }
  backendEl.textContent = "WebGL";
  return new Engine(canvas, true, { stencil: true, adaptToDeviceRatio: true, antialias: true });
}

async function main() {
  setStatus("Engine…");
  const engine = await createEngine();
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  engine.setHardwareScalingLevel(mobile ? 1.05 : 1.0);

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.45, 0.58, 0.65, 1);
  scene.ambientColor = new Color3(0.28, 0.3, 0.32);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0055;
  scene.fogColor = new Color3(0.52, 0.6, 0.64);
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = 1;
  scene.imageProcessingConfiguration.exposure = 1.08;
  scene.imageProcessingConfiguration.contrast = 1.1;

  const camera = new ArcRotateCamera("orbit", -Math.PI / 2.4, 1.12, 55, new Vector3(0, 12, 0), scene);
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 10;
  camera.upperRadiusLimit = 160;
  camera.lowerBetaLimit = 0.15;
  camera.upperBetaLimit = Math.PI / 2.05;
  camera.wheelPrecision = 30;
  camera.pinchPrecision = 40;
  camera.minZ = 0.15;

  const hemi = new HemisphericLight("hemi", new Vector3(0.2, 1, 0.25), scene);
  hemi.intensity = 0.5;
  hemi.groundColor = new Color3(0.18, 0.16, 0.12);
  const sun = new DirectionalLight("sun", new Vector3(-0.35, -1, 0.28), scene);
  sun.position = new Vector3(40, 70, -25);
  sun.intensity = 1.9;

  setStatus("Terrain…");
  const terrain = createGroveTerrain(scene);
  // lighter scatter — fewer rocks
  const shadowCasters: Mesh[] = [];

  const presets = listEzPresets();
  console.info("ez-tree presets", presets);

  setStatus("Generating ez-tree (Oak Large, ultra)…");
  // FEWER objects, MUCH higher detail per object
  const oak = createEzTree(scene, new Vector3(0, 0, 0), {
    preset: (presets.includes("Oak Large") ? "Oak Large" : presets[0]) as any,
    seed: 334,
    scale: 1.35,
    quality: "ultra",
  });
  shadowCasters.push(...oak.shadowCasters);

  setStatus("Generating ez-tree (Ash / Pine)…");
  const ashName = presets.find((p) => /ash/i.test(p)) ?? presets[Math.min(1, presets.length - 1)];
  const ash = createEzTree(scene, new Vector3(-22, 0, 14), {
    preset: ashName as any,
    seed: 90210,
    scale: 1.15,
    quality: "high",
  });
  shadowCasters.push(...ash.shadowCasters);

  const pineName = presets.find((p) => /pine/i.test(p)) ?? presets[Math.min(2, presets.length - 1)];
  const pine = createEzTree(scene, new Vector3(20, 0, 12), {
    preset: pineName as any,
    seed: 42,
    scale: 1.05,
    quality: "high",
  });
  shadowCasters.push(...pine.shadowCasters);

  setStatus("Giant violet titan fungus (1 only, max detail)…");
  // One titan fungus — not a forest of primitives
  const titan = createGiantFungus(scene, new Vector3(8, 0, -16), 1.9, "violet-titan", {
    detail: "full",
    satellites: true,
    midSize: true,
  });
  shadowCasters.push(...titan.shadowCasters);

  setStatus("Crystal cluster…");
  createCrystalCluster(scene, new Vector3(-10, 0, -8), 7);

  try {
    const sg = new ShadowGenerator(mobile ? 2048 : 4096, sun);
    sg.useBlurExponentialShadowMap = true;
    sg.blurKernel = 24;
    sg.darkness = 0.32;
    let added = 0;
    for (const m of shadowCasters) {
      if (added > 12) break;
      sg.addShadowCaster(m, true);
      added++;
    }
    terrain.ground.receiveShadows = true;
  } catch (e) {
    console.warn("shadows", e);
  }

  installGroveInteraction(
    scene,
    canvas,
    (msg) => {
      actionEl.textContent = msg;
    },
    (x, z, r) => terrain.dig(x, z, r),
  );

  const triTotal = oak.triangleEstimate + ash.triangleEstimate + pine.triangleEstimate;
  setStatus(
    `Library grove · ez-tree (${oak.preset}, ${ash.preset}, ${pine.preset}) · ~${triTotal} tree tris · 1 titan fungus · drag orbit · − hides HUD`,
  );

  engine.runRenderLoop(() => scene.render());
  window.addEventListener("resize", () => engine.resize());
}

main().catch((e) => {
  setStatus("Failed: " + (e?.message || e));
  console.error(e);
});
