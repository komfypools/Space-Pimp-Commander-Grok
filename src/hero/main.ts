import "./style.css";
import {
  ArcRotateCamera,
  Color3,
  Color4,
  CubeTexture,
  HDRCubeTexture,
  DirectionalLight,
  Engine,
  HemisphericLight,
  MeshBuilder,
  PBRMaterial,
  Scene,
  SceneLoader,
  ShadowGenerator,
  Vector3,
  WebGPUEngine,
  AbstractMesh,
  AnimationGroup,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

const canvas = document.querySelector<HTMLCanvasElement>("#view")!;
const statusEl = document.querySelector<HTMLElement>("#status")!;
const backendEl = document.querySelector<HTMLElement>("#backend")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const hudToggle = document.querySelector<HTMLButtonElement>("#hudToggle")!;
const hudShow = document.querySelector<HTMLButtonElement>("#hudShow")!;

function setStatus(m: string) {
  statusEl.textContent = m;
}
function setHudCollapsed(c: boolean) {
  hud.classList.toggle("collapsed", c);
  hud.hidden = c;
  hudShow.hidden = !c;
  try {
    localStorage.setItem("spc-hero-hud", c ? "0" : "1");
  } catch (_) {}
}
hudToggle.onclick = (e) => {
  e.stopPropagation();
  setHudCollapsed(true);
};
hudShow.onclick = (e) => {
  e.stopPropagation();
  setHudCollapsed(false);
};
try {
  if (localStorage.getItem("spc-hero-hud") === "0") setHudCollapsed(true);
} catch (_) {}

async function createEngine() {
  if (navigator.gpu) {
    try {
      const wg = new WebGPUEngine(canvas, { antialias: true, adaptToDeviceRatio: true });
      await wg.initAsync();
      backendEl.textContent = "WebGPU";
      return wg as unknown as Engine;
    } catch (_) {}
  }
  backendEl.textContent = "WebGL";
  return new Engine(canvas, true, { adaptToDeviceRatio: true, antialias: true });
}

let scene: Scene;
let camera: ArcRotateCamera;
let heroRoot: AbstractMesh | null = null;
let anims: AnimationGroup[] = [];
let shadowGen: ShadowGenerator | null = null;

function clearHero() {
  for (const a of anims) {
    try {
      a.stop();
      a.dispose();
    } catch (_) {}
  }
  anims = [];
  if (heroRoot) {
    heroRoot.dispose(false, true);
    heroRoot = null;
  }
}

async function loadLocalStatue() {
  clearHero();
  setStatus("Loading Poly Haven gothic_statue (2K PBR scan)…");
  const rootUrl = new URL("../assets/gothic_statue/", import.meta.url).href.replace(/\/src\/.*/, "/assets/gothic_statue/");
  // Vite public path
  const base = import.meta.env.BASE_URL + "assets/gothic_statue/";
  const result = await SceneLoader.ImportMeshAsync("", base, "gothic_statue_2k.gltf", scene);
  heroRoot = result.meshes[0];
  // Center and scale
  let min = new Vector3(1e9, 1e9, 1e9);
  let max = new Vector3(-1e9, -1e9, -1e9);
  for (const m of result.meshes) {
    m.receiveShadows = true;
    if (shadowGen) shadowGen.addShadowCaster(m, true);
    const bi = m.getBoundingInfo?.();
    if (!bi) continue;
    min = Vector3.Minimize(min, bi.boundingBox.minimumWorld);
    max = Vector3.Maximize(max, bi.boundingBox.maximumWorld);
  }
  const size = max.subtract(min);
  const tall = Math.max(size.y, 0.001);
  const scale = 12 / tall;
  for (const m of result.meshes) {
    if (!m.parent) {
      m.scaling.scaleInPlace(scale);
      m.position.y -= min.y * scale;
    }
  }
  camera.setTarget(new Vector3(0, 5, 0));
  camera.radius = 18;
  setStatus(
    `gothic_statue · Poly Haven CC0 photogrammetry · ${result.meshes.length} meshes · 2K albedo/normal/ARM · real HDRI`,
  );
}

async function loadDino(kind: "Trex" | "Spinosaurus") {
  clearHero();
  setStatus(`Loading Gobkit ${kind} GLB (CC0, CDN)…`);
  const url = `https://gobkit.com/freebies/dino/${kind}.glb`;
  const result = await SceneLoader.ImportMeshAsync("", "", url, scene);
  heroRoot = result.meshes[0];
  anims = result.animationGroups || [];
  // Scale large
  let minY = Infinity;
  let maxY = -Infinity;
  for (const m of result.meshes) {
    const bi = m.getBoundingInfo?.();
    if (!bi) continue;
    minY = Math.min(minY, bi.boundingBox.minimumWorld.y);
    maxY = Math.max(maxY, bi.boundingBox.maximumWorld.y);
  }
  const h = Math.max(maxY - minY, 0.01);
  const scale = 14 / h;
  const root = result.meshes.find((m) => !m.parent) || result.meshes[0];
  root.scaling.setAll(scale);
  root.position.y = 0;
  if (shadowGen) {
    for (const m of result.meshes) shadowGen.addShadowCaster(m, true);
  }
  // Play idle if present
  const idle = anims.find((a) => /idle/i.test(a.name)) || anims[0];
  if (idle) idle.start(true);
  camera.setTarget(new Vector3(0, 5, 0));
  camera.radius = 22;
  setStatus(
    `${kind} · Gobkit CC0 (stylized low-poly pack — not photogrammetry) · ${result.meshes.length} meshes · ${anims.length} clips. Statue button = real scanned textures.`,
  );
}

async function main() {
  setStatus("Engine…");
  const engine = await createEngine();
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  engine.setHardwareScalingLevel(mobile ? 1.05 : 1.0);

  scene = new Scene(engine);
  scene.clearColor = new Color4(0.02, 0.03, 0.05, 1);
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = 1;
  scene.imageProcessingConfiguration.exposure = 1.0;
  scene.imageProcessingConfiguration.contrast = 1.15;
  scene.environmentIntensity = 1.0;

  camera = new ArcRotateCamera("cam", -Math.PI / 2.2, 1.15, 20, new Vector3(0, 5, 0), scene);
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 4;
  camera.upperRadiusLimit = 80;
  camera.wheelPrecision = 40;
  camera.minZ = 0.05;

  const hemi = new HemisphericLight("hemi", new Vector3(0.2, 1, 0.3), scene);
  hemi.intensity = 0.25;
  const sun = new DirectionalLight("sun", new Vector3(-0.4, -1, 0.35), scene);
  sun.position = new Vector3(30, 50, -20);
  sun.intensity = 1.4;

  // HDRI environment (Poly Haven kloofendal, CC0) — realistic reflections + ambient
  setStatus("Loading HDRI environment…");
  try {
    const envUrl = import.meta.env.BASE_URL + "assets/env_2k.hdr";
    const hdr = new HDRCubeTexture(envUrl, scene, mobile ? 256 : 512, false, true, false, true);
    scene.environmentTexture = hdr;
    scene.createDefaultSkybox(hdr, true, 1000, 0.5, true);
  } catch (e) {
    console.warn("HDRI load failed", e);
  }

  // Ground with subtle PBR
  const ground = MeshBuilder.CreateGround("g", { width: 80, height: 80, subdivisions: 64 }, scene);
  const gmat = new PBRMaterial("gmat", scene);
  gmat.albedoColor = new Color3(0.12, 0.13, 0.14);
  gmat.metallic = 0.05;
  gmat.roughness = 0.7;
  ground.material = gmat;
  ground.receiveShadows = true;
  try {
    shadowGen = new ShadowGenerator(2048, sun);
    shadowGen.useBlurExponentialShadowMap = true;
    shadowGen.blurKernel = 16;
  } catch (_) {}

  document.querySelector("#btnStatue")!.addEventListener("click", () => {
    loadLocalStatue().catch((e) => setStatus("Statue failed: " + e.message));
  });
  document.querySelector("#btnDino")!.addEventListener("click", () => {
    loadDino("Trex").catch((e) => setStatus("Dino failed: " + e.message));
  });
  document.querySelector("#btnSpino")!.addEventListener("click", () => {
    loadDino("Spinosaurus").catch((e) => setStatus("Spino failed: " + e.message));
  });

  await loadLocalStatue().catch((e) => setStatus("Statue failed: " + e.message));

  engine.runRenderLoop(() => scene.render());
  window.addEventListener("resize", () => engine.resize());
}

main().catch((e) => setStatus("Failed: " + (e?.message || e)));
