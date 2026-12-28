import {
  ArcRotateCamera,
  Color3,
  Color4,
  DefaultRenderingPipeline,
  Engine,
  GlowLayer,
  HemisphericLight,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  Vector3,
  WebGPUEngine,
} from "@babylonjs/core";
import { createRadiolaria, createSporeCluster, type RadiolariaQuality } from "./radiolaria";

const canvas = document.getElementById("view") as HTMLCanvasElement;
const statusEl = document.getElementById("status")!;
const hud = document.getElementById("hud")!;
const hudToggle = document.getElementById("hudToggle")!;
const hudShow = document.getElementById("hudShow")!;

function setHudCollapsed(collapsed: boolean) {
  hud.classList.toggle("collapsed", collapsed);
  hudShow.hidden = !collapsed;
  try {
    localStorage.setItem("spc-micro-hud", collapsed ? "1" : "0");
  } catch {
    /* ignore */
  }
}

hudToggle.addEventListener("click", () => setHudCollapsed(true));
hudShow.addEventListener("click", () => setHudCollapsed(false));
try {
  if (localStorage.getItem("spc-micro-hud") === "1") setHudCollapsed(true);
} catch {
  /* ignore */
}

async function createEngine(): Promise<{ engine: Engine; backend: string }> {
  try {
    const gpu = new WebGPUEngine(canvas, {
      antialias: true,
      adaptToDeviceRatio: true,
    });
    await gpu.initAsync();
    return { engine: gpu as unknown as Engine, backend: "WebGPU" };
  } catch {
    const gl = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      adaptToDeviceRatio: true,
    });
    return { engine: gl, backend: "WebGL2" };
  }
}

function clearHero(scene: Scene) {
  for (const m of [...scene.meshes]) {
    if (
      m.name.startsWith("radiolaria_")
      || m.name.startsWith("edge_")
      || m.name.startsWith("spine_")
      || m.name.startsWith("inner_edge_")
      || m.name === "core"
      || m.name === "spores"
      || m.name.startsWith("spore_")
    ) {
      m.dispose(false, true);
    }
  }
}

async function main() {
  const { engine, backend } = await createEngine();
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.01, 0.015, 0.03, 1);

  const camera = new ArcRotateCamera(
    "cam",
    Math.PI * 0.35,
    Math.PI * 0.42,
    9.5,
    Vector3.Zero(),
    scene,
  );
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 3.5;
  camera.upperRadiusLimit = 22;
  camera.wheelPrecision = 40;
  camera.pinchPrecision = 40;
  camera.minZ = 0.1;

  const hemi = new HemisphericLight("hemi", new Vector3(0.2, 1, 0.3), scene);
  hemi.intensity = 0.35;
  hemi.groundColor = new Color3(0.02, 0.04, 0.08);

  const key = new PointLight("key", new Vector3(4, 5, -3), scene);
  key.intensity = 18;
  key.diffuse = new Color3(0.55, 0.75, 1.0);

  const rim = new PointLight("rim", new Vector3(-5, -2, 4), scene);
  rim.intensity = 12;
  rim.diffuse = new Color3(0.2, 0.7, 0.9);

  const fill = new PointLight("fill", new Vector3(0, -4, -2), scene);
  fill.intensity = 6;
  fill.diffuse = new Color3(0.4, 0.25, 0.55);

  const stage = MeshBuilder.CreateDisc("stage", { radius: 8, tessellation: 64 }, scene);
  stage.rotation.x = Math.PI / 2;
  stage.position.y = -3.2;
  const sm = new StandardMaterial("stageMat", scene);
  sm.diffuseColor = new Color3(0.03, 0.04, 0.06);
  sm.specularColor = new Color3(0.05, 0.08, 0.1);
  stage.material = sm;
  stage.isPickable = false;
  stage.freezeWorldMatrix();

  const glow = new GlowLayer("glow", scene, { blurKernelSize: 32 });
  glow.intensity = 0.55;

  try {
    const pipeline = new DefaultRenderingPipeline("rp", true, scene, [camera]);
    pipeline.fxaaEnabled = true;
    pipeline.bloomEnabled = true;
    pipeline.bloomThreshold = 0.65;
    pipeline.bloomWeight = 0.35;
    pipeline.bloomKernel = 48;
    pipeline.imageProcessingEnabled = true;
    if (pipeline.imageProcessing) {
      pipeline.imageProcessing.contrast = 1.15;
      pipeline.imageProcessing.exposure = 1.05;
      pipeline.imageProcessing.toneMappingEnabled = true;
    }
  } catch {
    /* optional */
  }

  let building = false;
  async function build(quality: RadiolariaQuality) {
    if (building) return;
    building = true;
    statusEl.textContent = `Building ${quality} lattice…`;
    await new Promise((r) => setTimeout(r, 30));
    clearHero(scene);
    const t0 = performance.now();
    const result = createRadiolaria(scene, quality);
    createSporeCluster(scene, quality === "ultra" ? 28 : 18);
    const ms = (performance.now() - t0).toFixed(0);
    statusEl.textContent =
      `${backend} · ${result.quality} · ~${Math.round(result.triangleCount).toLocaleString()} tris · ` +
      `${result.edgeCount} lattice edges · ${result.spineCount} spines · build ${ms}ms`;
    building = false;
  }

  document.getElementById("btnDense")!.addEventListener("click", () => void build("dense"));
  document.getElementById("btnUltra")!.addEventListener("click", () => void build("ultra"));

  await build("dense");

  engine.runRenderLoop(() => {
    scene.render();
  });
  window.addEventListener("resize", () => engine.resize());
}

main().catch((err) => {
  statusEl.textContent = `Init failed: ${err instanceof Error ? err.message : String(err)}`;
  console.error(err);
});
