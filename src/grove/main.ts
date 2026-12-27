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
import { createHeroTree, createGroveTree } from "./procedural-tree";
import { createFungiCluster } from "./procedural-fungi";
import { createCrystalCluster } from "./procedural-crystals";
import { createFungalForest } from "./procedural-giant-fungus";
import { createGroveTerrain, scatterGroundCover } from "./terrain";
import { installGroveInteraction } from "./interaction";

const canvas = document.querySelector<HTMLCanvasElement>("#grove")!;
const statusEl = document.querySelector<HTMLElement>("#status")!;
const actionEl = document.querySelector<HTMLElement>("#action")!;
const backendEl = document.querySelector<HTMLElement>("#backend")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const hudToggle = document.querySelector<HTMLButtonElement>("#hudToggle")!;
const hudShow = document.querySelector<HTMLButtonElement>("#hudShow")!;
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


function setStatus(msg: string) {
  statusEl.textContent = msg;
}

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
  setStatus("Starting high-detail engine…");
  const engine = await createEngine();
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  // Prefer sharpness over potato scaling on S23-class devices
  engine.setHardwareScalingLevel(mobile ? 1.05 : 1.0);

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.62, 0.55, 0.62, 1);
  scene.ambientColor = new Color3(0.25, 0.28, 0.3);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0065;
  scene.fogColor = new Color3(0.5, 0.58, 0.62);
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = 1; // ACES
  scene.imageProcessingConfiguration.exposure = 1.05;
  scene.imageProcessingConfiguration.contrast = 1.12;

  // Orbit camera — works on touch (drag to rotate, pinch/wheel zoom)
  const camera = new ArcRotateCamera(
    "orbit",
    -Math.PI / 2.3,
    1.15,
    62,
    new Vector3(0, 18, 4),
    scene,
  );
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 8;
  camera.upperRadiusLimit = 180;
  camera.lowerBetaLimit = 0.2;
  camera.upperBetaLimit = Math.PI / 2.05;
  camera.wheelPrecision = 25;
  camera.pinchPrecision = 40;
  camera.panningSensibility = 40;
  camera.minZ = 0.15;
  camera.fov = 0.85;

  const hemi = new HemisphericLight("hemi", new Vector3(0.15, 1, 0.25), scene);
  hemi.intensity = 0.48;
  hemi.groundColor = new Color3(0.2, 0.18, 0.12);
  hemi.specular = new Color3(0.15, 0.15, 0.12);

  const sun = new DirectionalLight("sun", new Vector3(-0.4, -1, 0.3), scene);
  sun.position = new Vector3(50, 80, -30);
  sun.intensity = 1.85;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 160;

  const fill = new HemisphericLight("fill", new Vector3(-0.5, 0.3, -0.4), scene);
  fill.intensity = 0.22;

  setStatus("Sculpting high-res terrain…");
  const terrain = createGroveTerrain(scene);
  const shadowCasters: Mesh[] = [];
  scatterGroundCover(scene, shadowCasters);

  setStatus("Raising fungal forest (6 species · titans)…");
  const forest = createFungalForest(scene, new Vector3(0, 0, 4), { titans: 10, includeCenterpiece: true });
  shadowCasters.push(...forest.shadowCasters);

  setStatus("Growing high-detail hero tree…");
  const hero = createHeroTree(scene, new Vector3(-32, 0, 28), 1.05);
  shadowCasters.push(...hero.shadowCasters);

  setStatus("Planting grove…");
  const ring = [
    { x: -20, z: 4, s: 0.75 },
    { x: 18, z: 10, s: 0.9 },
    { x: -14, z: 24, s: 0.65 },
    { x: 16, z: -10, s: 0.8 },
    { x: -24, z: -12, s: 0.6 },
    { x: 10, z: 30, s: 0.7 },
    { x: 26, z: 18, s: 0.55 },
    { x: -28, z: 16, s: 0.7 },
    { x: 22, z: -16, s: 0.65 },
    { x: -6, z: 32, s: 0.85 },
    { x: 30, z: 6, s: 0.5 },
    { x: -18, z: -22, s: 0.72 },
  ];
  for (const t of ring) {
    const gt = createGroveTree(scene, new Vector3(t.x, 0, t.z), t.s);
    shadowCasters.push(...gt.shadowCasters);
  }

  setStatus("Sprouting fungi…");
  createFungiCluster(scene, new Vector3(-7, 0, -3), 1);
  createFungiCluster(scene, new Vector3(8, 0, 4), 2);
  createFungiCluster(scene, new Vector3(-4, 0, 16), 3);
  createFungiCluster(scene, new Vector3(14, 0, 12), 4);

  setStatus("Growing crystal formations…");
  createCrystalCluster(scene, new Vector3(6, 0, -8), 1);
  createCrystalCluster(scene, new Vector3(-16, 0, 12), 2);
  createCrystalCluster(scene, new Vector3(14, 0, 18), 3);
  createCrystalCluster(scene, new Vector3(-8, 0, -14), 4);

  // Shadows (selective — hero + some trunks)
  try {
    const sg = new ShadowGenerator(mobile ? 2048 : 4096, sun);
    sg.useBlurExponentialShadowMap = true;
    sg.blurKernel = 16;
    sg.darkness = 0.35;
    let added = 0;
    for (const m of shadowCasters) {
      if (added > (mobile ? 120 : 220)) break;
      sg.addShadowCaster(m, false);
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

  // Double-tap / pick still works; drag orbits
  setStatus(
    `Fungal forest · ${scene.meshes.length} meshes · ${forest.count} giants · 6 species · orbit/zoom · tap to break`,
  );

  engine.runRenderLoop(() => scene.render());
  window.addEventListener("resize", () => engine.resize());
  console.info("SPC HD Grove", { meshes: scene.meshes.length, backend: backendEl.textContent });
}

main().catch((e) => {
  setStatus("Failed: " + (e?.message || e));
  console.error(e);
});
