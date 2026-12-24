import "./styles.css";
import {
  Color3,
  Color4,
  Animation,
  DirectionalLight,
  Engine,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  SceneLoader,
  StandardMaterial,
  Texture,
  TransformNode,
  UniversalCamera,
  Vector3,
  VertexData,
  WebGPUEngine,
} from "@babylonjs/core";
import "@babylonjs/loaders";
import { createBootyBayIdentitySimulation } from "./simulation/identity";
import { installSubstrateDiagnostic } from "./spatial-substrate/diagnostic";
import { installKilldozerGameplay } from "./gameplay/killdozer";
import { createFrontierVoxelTerrain, createVoxelMountainRange } from "./world/frontier-voxel-terrain";
import { detectRenderQuality, freezeStaticScene } from "./rendering/quality";

declare global {
  interface Window {
    __SPC_E2E__?: {
      getState: () => {
        started: boolean;
        camera: { x: number; y: number; z: number; rotationY: number; rotationX: number };
        pointerLocked: boolean;
        saloonDoorsOpen: boolean;
        npcPosition: { x: number; z: number };
        slugBodyVisible: boolean;
        hostBodyVisible: boolean;
        npcModelLoaded: boolean;
        npcAnimationNames: string[];
        identity: { activeHostId: string | null; hosts: Array<{ id: string; name: string; memories: string[]; inventory: string[]; inhabited: boolean; inhabitationCount: number }> };
        killdozer: { driving: boolean; speed: number; cash: number; product: number; heat: number; demolished: number; totalBlocks: number; claimed: boolean; guardAlive: boolean; guardLoaded: boolean; remainingCells: number; fallingAssemblies: number; voxelPitch: number; vehicleVoxelCount: number; dozerPosition: { x: number; z: number } };
      };
      teleportToSaloon: () => void;
      teleportToHost: () => void;
      inhabitHost: () => boolean;
      leaveHost: () => boolean;
      applyMouseLookDelta: (movementX: number, movementY: number) => void;
      recordHostMemory: (memory: string) => boolean;
    };
  }
}

const identity = createBootyBayIdentitySimulation();
const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const isE2E = import.meta.env.MODE === "e2e";
const quality = detectRenderQuality({ e2e: isE2E });

/**
 * Match combined-frontier benchmark: WebGPU first when available and preferred,
 * WebGL fallback otherwise. E2E stays on WebGL for software-GL CI stability.
 */
async function createRenderEngine(): Promise<{ engine: Engine | WebGPUEngine; backend: "WebGPU" | "WebGL2/WebGL" }> {
  const wantsWebGPU = quality.preferWebGPU && quality.webgpu && !isE2E;
  if (wantsWebGPU) {
    try {
      const webgpu = new WebGPUEngine(canvas, {
        antialias: quality.antialias,
        adaptToDeviceRatio: false,
      });
      await webgpu.initAsync();
      return { engine: webgpu, backend: "WebGPU" };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn("SPC WebGPU init failed; falling back to WebGL:", message);
    }
  }
  const webgl = new Engine(canvas, true, {
    preserveDrawingBuffer: false,
    stencil: true,
    antialias: quality.antialias,
    adaptToDeviceRatio: false,
  });
  return { engine: webgl, backend: "WebGL2/WebGL" };
}

const { engine, backend: renderBackend } = await createRenderEngine();
// Device-aware pixel budget: mobile phones drop resolution before effects.
// E2E keeps a heavy scale so SwiftShader stays responsive for automation.
engine.setHardwareScalingLevel(quality.hardwareScaling);
console.info("SPC render quality:", quality.tier, quality.label, {
  backend: renderBackend,
  hardwareScaling: quality.hardwareScaling,
  terrainPitch: quality.terrainPitch,
  mountainStep: quality.mountainStep,
  webgpuAvailable: quality.webgpu,
  preferWebGPU: quality.preferWebGPU,
  deviceMemoryGB: quality.deviceMemoryGB,
});
// Expose for quick field checks in mobile browser consoles.
(window as Window & { __SPC_RENDER__?: { backend: string; tier: string } }).__SPC_RENDER__ = {
  backend: renderBackend,
  tier: quality.tier,
};

const scene = new Scene(engine);
scene.skipPointerMovePicking = true;
scene.blockMaterialDirtyMechanism = true;
const substrateDiagnostic = installSubstrateDiagnostic(scene);
scene.clearColor = new Color4(0.31, 0.48, 0.55, 1); // dusty alien blue sky, distinct from the copper terrain
scene.fogMode = Scene.FOGMODE_EXP2;
scene.fogDensity = quality.fogDensity;
scene.fogColor = new Color3(0.39, 0.53, 0.56); // cool atmospheric haze preserves warm ground and mountain contrast
scene.collisionsEnabled = true;
scene.gravity = new Vector3(0, -0.32, 0);

const camera = new UniversalCamera("frontier-walker", new Vector3(0, 1.8, -19), scene);
camera.setTarget(new Vector3(0, 1.8, 5));
camera.attachControl(canvas, true);
// Babylon pointer-lock input varies across headless Chromium builds. Own the
// locked-mouse delta explicitly so desktop look remains deterministic everywhere.
camera.inputs.removeByType("FreeCameraMouseInput");
function applyMouseLookDelta(movementX: number, movementY: number) {
  camera.rotation.y += movementX / camera.angularSensibility;
  camera.rotation.x = Math.max(-1.35, Math.min(1.35, camera.rotation.x + movementY / camera.angularSensibility));
}
document.addEventListener("mousemove", (event) => {
  if (document.pointerLockElement !== canvas) return;
  applyMouseLookDelta(event.movementX, event.movementY);
});
const WALK_SPEED = 1.15;
const RUN_SPEED = 2.6;
camera.speed = WALK_SPEED;
camera.angularSensibility = 2600;
camera.inertia = 0.72;
camera.minZ = 0.08;
camera.checkCollisions = true;
camera.applyGravity = true;
camera.ellipsoid = new Vector3(0.42, 0.9, 0.42);
camera.ellipsoidOffset = new Vector3(0, 0.9, 0);
camera.keysUp.push(87);
camera.keysDown.push(83);
camera.keysLeft.push(65);

camera.keysRight.push(68);

// Touch controls are independent of pointer lock, which mobile browsers do not
// reliably support. The left pad supplies movement; the right pad supplies look.
const touchControls = {
  moveX: 0,
  moveY: 0,
  lookPointer: null as number | null,
  lookX: 0,
  lookY: 0,
  sprint: false,
};
const mobileControls = document.querySelector<HTMLElement>("#mobile-controls");
const movePad = document.querySelector<HTMLElement>("#move-pad");
const moveStick = document.querySelector<HTMLElement>("#move-stick");
const lookPad = document.querySelector<HTMLElement>("#look-pad");
function setMoveFromPointer(event: PointerEvent) {
  if (!movePad || !moveStick) return;
  const rect = movePad.getBoundingClientRect();
  const radius = Math.min(rect.width, rect.height) * 0.36;
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  const length = Math.hypot(dx, dy);
  const scale = length > radius ? radius / length : 1;
  const x = dx * scale;
  const y = dy * scale;
  touchControls.moveX = x / radius;
  touchControls.moveY = y / radius;
  moveStick.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
}
movePad?.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  movePad.setPointerCapture(event.pointerId);
  setMoveFromPointer(event);
});
movePad?.addEventListener("pointermove", (event) => {
  if (movePad.hasPointerCapture(event.pointerId)) setMoveFromPointer(event);
});
const resetMove = (event: PointerEvent) => {
  if (movePad?.hasPointerCapture(event.pointerId)) movePad.releasePointerCapture(event.pointerId);
  touchControls.moveX = 0;
  touchControls.moveY = 0;
  if (moveStick) moveStick.style.transform = "translate(-50%, -50%)";
};
movePad?.addEventListener("pointerup", resetMove);
movePad?.addEventListener("pointercancel", resetMove);
lookPad?.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  lookPad.setPointerCapture(event.pointerId);
  touchControls.lookPointer = event.pointerId;
  touchControls.lookX = event.clientX;
  touchControls.lookY = event.clientY;
});
lookPad?.addEventListener("pointermove", (event) => {
  if (touchControls.lookPointer !== event.pointerId) return;
  event.preventDefault();
  const dx = event.clientX - touchControls.lookX;
  const dy = event.clientY - touchControls.lookY;
  touchControls.lookX = event.clientX;
  touchControls.lookY = event.clientY;
  camera.rotation.y += dx * 0.006;
  camera.rotation.x = Math.max(-1.35, Math.min(1.35, camera.rotation.x + dy * 0.004));
});
const endLook = (event: PointerEvent) => {
  if (touchControls.lookPointer === event.pointerId) touchControls.lookPointer = null;
};
lookPad?.addEventListener("pointerup", endLook);
lookPad?.addEventListener("pointercancel", endLook);
document.querySelectorAll<HTMLElement>("[data-game-key]").forEach((button) => {
  const key = button.dataset.gameKey!;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    if (key === "shift") {
      touchControls.sprint = true;
      camera.speed = RUN_SPEED;
    } else {
      window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    }
  });
  const release = (event: PointerEvent) => {
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    if (key === "shift") {
      touchControls.sprint = false;
      camera.speed = WALK_SPEED;
    }
  };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
});

const mat = (name: string, color: string, roughness = 0.9) => {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = Color3.FromHexString(color);
  m.roughness = roughness;
  return m;
};
const materials = {
  sand: mat("sun-baked ochre", "#b87550"),
  road: mat("old red dirt", "#75483e"),
  wood: mat("weathered cedar", "#684638"),
  woodLight: mat("sunlit timber", "#b47a50"),
  cream: mat("aged plaster", "#d4ae79"),
  roof: mat("oxidized terracotta", "#743d3d"),
  dark: mat("deep shadow", "#292b38"),
  teal: mat("patina teal", "#397b78"),
  gold: mat("brass", "#d59b4e", 0.45),
  glass: mat("smoky window glass", "#344c59", 0.25),
  cactus: mat("dusty alien jade", "#587f65"),
  leaf: mat("muted sage", "#8c9a65"),
  leather: mat("worn saddle leather", "#4b3028"),
  denim: mat("dusty indigo denim", "#344b62"),
  ivory: mat("warm bone", "#d7c5a1"),
  rust: mat("copper rust", "#a45138"),
  skin: mat("sun-weathered skin", "#b97855"),
  hair: mat("dark chestnut hair", "#34252a"),
};

const hemi = new HemisphericLight("warm sky fill", new Vector3(0, 1, 0), scene);
hemi.intensity = 0.82;
hemi.diffuse = new Color3(1, 0.78, 0.62);
hemi.groundColor = new Color3(0.25, 0.16, 0.19);
const sun = new DirectionalLight("late frontier sun", new Vector3(-0.55, -0.75, 0.3), scene);
sun.position = new Vector3(35, 48, -30);
sun.intensity = 2.0;
sun.diffuse = new Color3(1, 0.69, 0.45);

function solid(mesh: Mesh, material: PBRMaterial | StandardMaterial, collide = true) {
  mesh.material = material;
  mesh.checkCollisions = collide;
  // No ShadowGenerator in the playable path — skip receiveShadows work on mobile/desktop.
  mesh.receiveShadows = quality.receiveShadows;
  return mesh;
}
function box(name: string, position: Vector3, size: Vector3, material: PBRMaterial, rotationY = 0) {
  const mesh = MeshBuilder.CreateBox(name, { width: size.x, height: size.y, depth: size.z }, scene);
  mesh.position.copyFrom(position);
  mesh.rotation.y = rotationY;
  return solid(mesh, material);
}
function cylinder(name: string, position: Vector3, diameter: number, height: number, material: PBRMaterial, tessellation = 10) {
  const mesh = MeshBuilder.CreateCylinder(name, { diameter, height, tessellation }, scene);
  mesh.position.copyFrom(position);
  return solid(mesh, material);
}
function sphere(name: string, position: Vector3, diameter: number, material: PBRMaterial, segments = 12) {
  const mesh = MeshBuilder.CreateSphere(name, { diameter, segments }, scene);
  mesh.position.copyFrom(position);
  return solid(mesh, material, false);
}

// Broad, walkable frontier ground and the worn track into town.
const ground = MeshBuilder.CreateGround("Pimpala red-earth plain", { width: 190, height: 190, subdivisions: 2 }, scene);
solid(ground, materials.sand);
// A deterministic, tileable dust-and-grit texture gives the whole plain real
// surface variation without a network dependency or a large texture download.
const terrainCanvas = document.createElement("canvas");
terrainCanvas.width = 256;
terrainCanvas.height = 256;
const terrainContext = terrainCanvas.getContext("2d")!;
const terrainPixels = terrainContext.createImageData(256, 256);
let terrainSeed = 73129;
const terrainRandom = () => {
  terrainSeed = (terrainSeed * 1664525 + 1013904223) >>> 0;
  return terrainSeed / 4294967296;
};
for (let y = 0; y < 256; y++) {
  for (let x = 0; x < 256; x++) {
    const grain = (terrainRandom() - 0.5) * 30;
    const band = Math.sin(x * 0.075 + Math.sin(y * 0.04) * 2.1) * 5;
    const fleck = terrainRandom() > 0.992 ? 22 : 0;
    const value = grain + band + fleck;
    const index = (y * 256 + x) * 4;
    terrainPixels.data[index] = Math.max(0, Math.min(255, 176 + value));
    terrainPixels.data[index + 1] = Math.max(0, Math.min(255, 111 + value * 0.72));
    terrainPixels.data[index + 2] = Math.max(0, Math.min(255, 75 + value * 0.5));
    terrainPixels.data[index + 3] = 255;
  }
}
terrainContext.putImageData(terrainPixels, 0, 0);
const terrainTexture = new Texture(terrainCanvas.toDataURL("image/png"), scene, false, false);
terrainTexture.uScale = 22;
terrainTexture.vScale = 22;
const terrainMaterial = mat("Pimpala layered red desert soil", "#ffffff");
terrainMaterial.albedoTexture = terrainTexture;
terrainMaterial.roughness = 1;
ground.material = terrainMaterial;
// Replace the flat plane with actual 0.5m voxel columns and exposed cliff faces.
ground.isVisible = false;
const frontierVoxelTerrain = createFrontierVoxelTerrain(scene, terrainMaterial, { pitch: quality.terrainPitch, extent: quality.terrainExtent });
console.info("Volumetric frontier voxel terrain:", frontierVoxelTerrain.cells, "cells,", frontierVoxelTerrain.exposedFaces, "faces,", frontierVoxelTerrain.chunks.length, "chunks");
// The imported modular main-street kit supplies its own street and boardwalk.

// Procedural mountain ranges: deterministic ridged noise, warped crests and
// broad foothills. These are actual triangulated heightfields, not primitive
// cylinders. A modest grid keeps the distant silhouettes inexpensive to render.
function mountainHash(x: number, z: number, seed: number) {
  const value = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}
function mountainNoise(x: number, z: number, seed: number) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = mountainHash(ix, iz, seed), b = mountainHash(ix + 1, iz, seed);
  const c = mountainHash(ix, iz + 1, seed), d = mountainHash(ix + 1, iz + 1, seed);
  const top = a + (b - a) * sx, bottom = c + (d - c) * sx;
  return top + (bottom - top) * sz;
}
function mountainFbm(x: number, z: number, seed: number, octaves = 5) {
  let sum = 0, amplitude = 0.56, frequency = 1, total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    sum += mountainNoise(x * frequency, z * frequency, seed + octave * 17) * amplitude;
    total += amplitude;
    frequency *= 2.03;
    amplitude *= 0.49;
  }
  return sum / total;
}
function buildMountainRange(name: string, centerX: number, centerZ: number, width: number, depth: number, rotation: number, seed: number) {
  const columns = 112, rows = 36;
  const positions: number[] = [], indices: number[] = [], colors: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const v = row / rows * 2 - 1;
    for (let column = 0; column <= columns; column++) {
      const u = column / columns * 2 - 1;
      const warp = mountainFbm(u * 2.1 + seed, v * 2.7 - seed, seed + 3, 3);
      const warpedU = u + warp * 0.15;
      const ridge = mountainFbm(warpedU * 3.3, v * 2.4, seed + 11, 5);
      const sharp = 1 - Math.abs(mountainFbm(warpedU * 5.2 + 8, v * 4.5, seed + 29, 4));
      const foothill = Math.max(0, 1 - Math.abs(v) * 0.9);
      const crest = Math.pow(Math.max(0, 1 - Math.abs(v - warp * 0.11) / 0.82), 1.35);
      const peakShape = 0.52 + Math.max(0, ridge) * 0.58 + sharp * 0.20;
      const height = foothill * crest * peakShape * (17 + 5 * mountainFbm(u * 1.6, v * 1.8, seed + 47, 3));
      const localX = u * width * 0.5;
      const localZ = v * depth * 0.5;
      const cos = Math.cos(rotation), sin = Math.sin(rotation);
      positions.push(centerX + localX * cos - localZ * sin, Math.max(0, height), centerZ + localX * sin + localZ * cos);
      const elevation = Math.min(1, height / 23);
      const rock = Math.max(0, Math.min(1, (Math.abs(ridge) * 0.8 + elevation * 0.35)));
      // Rust-red foothills transition to ochre and exposed pale stone at peaks.
      colors.push(0.43 + elevation * 0.29 + rock * 0.10, 0.22 + elevation * 0.22 + rock * 0.13, 0.16 + elevation * 0.16 + rock * 0.12, 1);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column, b = a + columns + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const mesh = new Mesh(name, scene);
  const vertexData = new VertexData();
  vertexData.positions = positions;
  vertexData.indices = indices;
  vertexData.colors = colors;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  vertexData.normals = normals;
  vertexData.applyToMesh(mesh, false);
  const material = new StandardMaterial(name + " layered sandstone", scene);
  material.diffuseColor = Color3.White();
  material.specularColor = new Color3(0.08, 0.06, 0.05);
  material.specularPower = 12;
  mesh.useVertexColors = true;
  material.backFaceCulling = false;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.checkCollisions = false;
  mesh.receiveShadows = true;
  mesh.metadata = { worldObjectId: "pimpala.terrain." + name, objectType: "procedural-mountain-range", seed };
  return mesh;
}
const mountainRanges = [
  buildMountainRange("Copperback northern range", 0, 81, 112, 42, 0.03, 101),
  buildMountainRange("Redglass southern range", -5, -83, 118, 44, -0.06, 209),
  buildMountainRange("Cinderwall western range", -82, 1, 106, 42, Math.PI / 2 + 0.04, 317),
  buildMountainRange("Sunspine eastern range", 84, 4, 110, 43, Math.PI / 2 - 0.05, 431),
];
console.info("Procedural mountain ranges generated:", mountainRanges.length, "heightfield meshes");
for (const range of mountainRanges) range.setEnabled(false);
const mountainSpecs: Array<[string, number, number, number, number, number, number]> = [
  ["Copperback", 0, 81, 112, 42, 0.03, 101],
  ["Redglass", -5, -83, 118, 44, -0.06, 209],
  ["Cinderwall", -82, 1, 106, 42, Math.PI / 2 + 0.04, 317],
  ["Sunspine", 84, 4, 110, 43, Math.PI / 2 - 0.05, 431],
];
const voxelMountainRanges = mountainSpecs
  .slice(0, quality.mountainCount)
  .map(([name, x, z, w, d, rot, seed]) =>
    createVoxelMountainRange(scene, name, x, z, w, d, rot, seed, quality.mountainStep));
console.info("Voxel mountain ranges generated:", voxelMountainRanges.length, "chunked voxel meshes @ step", quality.mountainStep);
const moonMat = mat("bustoria pale moon", "#d7b99b", 1);
const moonSegments = Math.max(8, Math.round(18 * quality.meshSegmentsScale));
const moon = sphere("Bustoria rising", new Vector3(37, 24, 65), 10, moonMat, moonSegments);
moon.scaling.y = 0.9;

const FRONTIER_KIT_URL = "https://cdn.3dassets.dev/assets/30133/v1/model.glb";
void SceneLoader.ImportMeshAsync("", "https://cdn.3dassets.dev/assets/30133/v1/", "model.glb", scene)
  .then(({ meshes, animationGroups }) => {
    const root = meshes[0];
    if (root) {
      root.rotation.y = Math.PI / 2;
      root.position.set(0, 0, 23);
    }
    for (const mesh of meshes) {
      if (mesh !== root && mesh.getTotalVertices() > 0) mesh.checkCollisions = true;
    }
    for (const animation of animationGroups) animation.start(true);
    showToast("Booty Bay main street loaded.");
    console.info("Frontier asset kit loaded:", FRONTIER_KIT_URL, meshes.length, "meshes");
  })
  .catch((error: unknown) => {
    console.error("Could not load the frontier asset kit:", error);
    makeBuilding("Loose Goose Saloon fallback", -10, 17, 10, 8, materials.cream, "LOOSE GOOSE", materials.teal);
    makeBuilding("Long Arm Sheriff fallback", 11, 18, 8, 7, materials.woodLight, "SHERIFF", materials.gold);
    makeBuilding("Quiki-Mart fallback", -11, 35, 8, 7, materials.woodLight, "QUIKI-MART", materials.teal);
    makeBuilding("Beef's Emporium fallback", 11, 36, 9, 8, materials.cream, "BEEF'S", materials.gold);
    showToast("Frontier kit unavailable — using the local storefront fallback.");
  });

// A stylized, fully modelled exterior building kit. These are first-pass
// scene assets; the asset pipeline tracks higher-quality sourced replacements.
function makeBuilding(name: string, x: number, z: number, width: number, depth: number, wall: PBRMaterial, sign: string, accent: PBRMaterial) {
  const front = z - depth / 2;
  box(name + " main structure", new Vector3(x, 2.1, z), new Vector3(width, 4.2, depth), wall);
  box(name + " foundation", new Vector3(x, 0.22, z), new Vector3(width + 0.35, 0.44, depth + 0.3), materials.dark);
  // Gabled roof: two broad sloping panels, ridge aligned with the building.
  const roofA = box(name + " roof left", new Vector3(x - width * 0.24, 4.45, z), new Vector3(width * 0.57, 0.24, depth + 1.0), materials.roof);
  roofA.rotation.z = -0.48;
  const roofB = box(name + " roof right", new Vector3(x + width * 0.24, 4.45, z), new Vector3(width * 0.57, 0.24, depth + 1.0), materials.roof);
  roofB.rotation.z = 0.48;
  // Front porch, posts and broad steps.
  box(name + " porch deck", new Vector3(x, 0.42, front - 1.15), new Vector3(width + 1.0, 0.28, 2.5), materials.wood);
  box(name + " porch awning", new Vector3(x, 3.35, front - 1.12), new Vector3(width + 0.8, 0.22, 2.65), materials.roof);
  for (const dx of [-width / 2 - 0.1, width / 2 + 0.1]) {
    box(name + " porch post", new Vector3(x + dx, 1.9, front - 2.05), new Vector3(0.2, 3.0, 0.2), materials.woodLight);
  }
  box(name + " entrance", new Vector3(x, 1.25, front - 0.035), new Vector3(1.05, 2.5, 0.16), materials.dark);
  box(name + " door", new Vector3(x, 1.18, front - 0.13), new Vector3(0.86, 2.25, 0.1), materials.woodLight);
  // Framed windows either side of the door.
  for (const dx of [-width * 0.31, width * 0.31]) {
    box(name + " window frame", new Vector3(x + dx, 2.35, front - 0.075), new Vector3(1.45, 1.15, 0.18), materials.wood);
    box(name + " window glass", new Vector3(x + dx, 2.35, front - 0.18), new Vector3(1.16, 0.87, 0.06), materials.glass);
    box(name + " window crossbar", new Vector3(x + dx, 2.35, front - 0.23), new Vector3(0.07, 0.92, 0.05), materials.woodLight);
  }
  box(name + " sign board", new Vector3(x, 3.62, front - 0.28), new Vector3(Math.min(width * 0.72, 5.2), 0.55, 0.16), materials.dark);
  box(name + " sign inset", new Vector3(x, 3.62, front - 0.39), new Vector3(Math.min(width * 0.66, 4.8), 0.36, 0.05), accent);
  // Side awning trim and exterior lanterns.
  for (const dx of [-width * 0.43, width * 0.43]) {
    box(name + " lantern mount", new Vector3(x + dx, 2.9, front - 0.22), new Vector3(0.12, 0.55, 0.12), materials.dark);
    const lamp = sphere(name + " lantern glow", new Vector3(x + dx, 2.62, front - 0.25), 0.34, materials.gold, 8);
    lamp.scaling.y = 1.15;
  }
  return { x, z, width, depth, sign };
}

// The Loose Goose is a separate, walk-in saloon built from the same frontier kit.
// Its room shell is local geometry; the furnished bar-room pieces are source GLBs.
const saloonPosition = new Vector3(16.8, 0, 21);
const saloonEntrance = new Vector3(16.8, 0, 27.4);
let saloonDoorsOpen = false;
let saloonDoorCollider: Mesh | null = null;
const saloonDoorPivots: TransformNode[] = [];

function animateSaloonDoors(open: boolean) {
  const targets = [-1.18, 1.18];
  saloonDoorPivots.forEach((pivot, index) => {
    scene.stopAnimation(pivot);
    const animation = new Animation(
      `loose-goose-batwing-${index}`,
      "rotation.y",
      60,
      Animation.ANIMATIONTYPE_FLOAT,
      Animation.ANIMATIONLOOPMODE_CONSTANT,
    );
    animation.setKeys([
      { frame: 0, value: pivot.rotation.y },
      { frame: 18, value: open ? targets[index] : 0 },
    ]);
    scene.beginDirectAnimation(pivot, [animation], 0, 18, false);
  });
}

async function buildLooseGoose() {
  // The complete Copperbluff assembly is one authored GLB: facade, two floors,
  // balcony, bat-wing doors and furnished bar. Keep it as a single source asset.
  const imported = await SceneLoader.ImportMeshAsync(
    "",
    `${import.meta.env.BASE_URL}assets/copperbluff/models/`,
    "town_saloon.glb",
    scene,
  );
  const saloon = imported.meshes.find((mesh) => mesh.name === "town_saloon") ?? imported.meshes[0];
  if (!saloon) throw new Error("Copperbluff town_saloon.glb contained no mesh.");
  saloon.position.copyFrom(saloonPosition);
  saloon.checkCollisions = false;
  saloon.isPickable = true;
  saloon.metadata = {
    ...(saloon.metadata ?? {}),
    worldObjectId: "pimpala.booty-bay.loose-goose-saloon",
    displayName: "The Loose Goose Saloon",
    objectType: "building",
    assetSource: "Copperbluff Main Street Kit",
  };
  // Tag every imported part so contextual interaction can target saloon fixtures
  // without accidentally selecting terrain, street props or another building.
  for (const mesh of imported.meshes) {
    if (mesh.getTotalVertices() > 0) {
      // The GLB's per-mesh bounds overlap the explicit room colliders.
      // Use the purpose-built room shell below as the sole collision source.
      mesh.checkCollisions = false;
      mesh.isPickable = true;
      mesh.metadata = {
        ...(mesh.metadata ?? {}),
        buildingId: "pimpala.booty-bay.loose-goose-saloon",
        assetSource: "Copperbluff Main Street Kit",
      };
    }
  }
  for (const animation of imported.animationGroups) {
    animation.start(true);
    console.info("Saloon animation:", animation.name);
  }

  // Babylon's ellipsoid collision uses mesh bounds rather than the GLB's
  // individual triangles. Invisible wall segments therefore preserve a clear
  // doorway and a walkable interior instead of sealing the whole building.
  const collider = (name: string, position: Vector3, size: Vector3) => {
    const wall = box(name, position, size, materials.dark);
    wall.isVisible = false;
    wall.isPickable = false;
    wall.metadata = { collisionProxy: true, buildingId: "pimpala.booty-bay.loose-goose-saloon" };
    return wall;
  };
  // Side walls and rear wall; the front is split around the bat-wing entrance.
  collider("Loose Goose collision left wall", new Vector3(12.72, 2.35, 21), new Vector3(0.24, 4.7, 10.3));
  collider("Loose Goose collision right wall", new Vector3(20.88, 2.35, 21), new Vector3(0.24, 4.7, 10.3));
  collider("Loose Goose collision rear wall", new Vector3(16.8, 2.35, 16.0), new Vector3(8.0, 4.7, 0.24));
  collider("Loose Goose collision front left", new Vector3(14.55, 2.35, 27.55), new Vector3(3.5, 4.7, 0.24));
  collider("Loose Goose collision front right", new Vector3(19.05, 2.35, 27.55), new Vector3(3.5, 4.7, 0.24));

  // The kit's floor is raised 0.4m. Supply a simple walkable collision
  // surface and two low approach steps; the rendered GLB remains untouched.
  collider("Loose Goose walkable interior floor", new Vector3(16.8, 0.19, 21.35), new Vector3(7.75, 0.38, 9.55));
  collider("Loose Goose entry step lower", new Vector3(16.8, 0.10, 27.20), new Vector3(1.7, 0.20, 0.42));
  collider("Loose Goose entry step upper", new Vector3(16.8, 0.30, 26.78), new Vector3(1.7, 0.20, 0.42));

  // The assembled saloon is a single static mesh, so its moving door leaves
  // are loaded from the kit's separate mechanism exports and given real hinges.
  const leafFiles = ["demo_batwing_doors_leaf_0.glb", "demo_batwing_doors_leaf_1.glb"];
  for (let index = 0; index < leafFiles.length; index++) {
    const leafImport = await SceneLoader.ImportMeshAsync(
      "",
      `${import.meta.env.BASE_URL}assets/copperbluff/demo-reference/`,
      leafFiles[index],
      scene,
    );
    const leaf = leafImport.meshes.find((mesh) => mesh.getTotalVertices() > 0);
    if (!leaf) throw new Error(`Copperbluff door leaf failed to load: ${leafFiles[index]}`);
    const left = index === 0;
    const hinge = new TransformNode(`Loose Goose batwing hinge ${index}`, scene);
    hinge.position.set(16.8 + (left ? -0.525 : 0.525), 0, 27.64);
    leaf.parent = hinge;
    leaf.position.set(left ? 0.525 : -0.525, 0, 0);
    leaf.checkCollisions = false;
    leaf.isPickable = true;
    leaf.metadata = {
      ...(leaf.metadata ?? {}),
      buildingId: "pimpala.booty-bay.loose-goose-saloon",
      objectType: "interactive-door-leaf",
      assetSource: "Copperbluff Main Street Kit",
    };
    saloonDoorPivots.push(hinge);
  }

  saloonDoorCollider = collider("Loose Goose closed batwing collision", new Vector3(16.8, 1.05, 27.55), new Vector3(1.55, 2.1, 0.22));
  showToast("The Loose Goose is open. The batwings are ready to swing; approach the doors and press E.");
  console.info("Copperbluff Loose Goose loaded:", imported.meshes.length, "mesh nodes; two hinged door leaves");
}

void buildLooseGoose().catch((error: unknown) => {
  console.error("Could not load the Copperbluff Loose Goose:", error);
  showToast("The Loose Goose asset could not load.");
});

// Marlow is a real rigged GLB character, not a procedural collection of primitives.
const marlowPosition = new Vector3(0, 0, 0);
const marlowRoot = new TransformNode("Marlow Finch physical body", scene);
marlowRoot.position.copyFrom(marlowPosition);
marlowRoot.metadata = { worldObjectId: "npc.marlow", displayName: "Marlow Finch", objectType: "npc", assetSource: "Grab3D Mechanic (CC0, 600k triangles, 4K PBR)" };
let marlowModelMeshes: import("@babylonjs/core").AbstractMesh[] = [];
let marlowAnimationGroups: import("@babylonjs/core").AnimationGroup[] = [];
let activeMarlowAnimation: import("@babylonjs/core").AnimationGroup | null = null;
let marlowModelLoaded = false;

function setMarlowAnimation(name: "idle" | "walk" | "run") {
  const next = marlowAnimationGroups.find((group) => group.name.toLowerCase().includes(name));
  if (!next) { activeMarlowAnimation?.stop(); activeMarlowAnimation = null; return; }
  if (next === activeMarlowAnimation) return;
  activeMarlowAnimation?.stop();
  next.start(true);
  activeMarlowAnimation = next;
}

async function loadMarlowCharacter() {
  const imported = await SceneLoader.ImportMeshAsync(
    "",
    `${import.meta.env.BASE_URL}assets/npc/`,
    "marlow-bartender.glb",
    scene,
  );
  const modelRoot = imported.meshes[0];
  if (!modelRoot) throw new Error("Gobkit Bartender GLB contains no root mesh.");
  modelRoot.parent = marlowRoot;
  modelRoot.position.set(0, 0, 0);
  modelRoot.computeWorldMatrix(true);
  const bounds = modelRoot.getHierarchyBoundingVectors(true);
  const sourceHeight = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(sourceHeight) || sourceHeight <= 0) throw new Error("Marlow GLB has invalid character bounds.");
  const characterScale = 2.25 / sourceHeight;
  modelRoot.scaling.scaleInPlace(characterScale);
  modelRoot.position.y = -bounds.min.y * characterScale;

  marlowModelMeshes = imported.meshes.filter((mesh) => mesh.getTotalVertices() > 0);
  for (const mesh of marlowModelMeshes) {
    mesh.checkCollisions = false;
    if (isE2E) mesh.isVisible = false;
    mesh.isPickable = true;
    mesh.metadata = {
      ...(mesh.metadata ?? {}),
      worldObjectId: "npc.marlow",
      displayName: "Marlow Finch",
      objectType: "npc",
      assetSource: "Grab3D Mechanic — CC0, 600,488 triangles, 4K PBR textures",
    };
  }
  marlowAnimationGroups = imported.animationGroups;
  if (!marlowAnimationGroups.some((group) => /walk/i.test(group.name)) || !marlowAnimationGroups.some((group) => /run/i.test(group.name))) throw new Error("Marlow high-detail character must include walk and run skeletal animations.");
  setMarlowAnimation("idle");
  marlowModelLoaded = true;
  console.info("Marlow rigged character loaded:", marlowModelMeshes.length, "meshes;", marlowAnimationGroups.map((group) => group.name).join(", "));
  showToast("Marlow Finch has arrived. His new rig and animations are ready.");
}

void loadMarlowCharacter().catch((error: unknown) => {
  console.error("Could not load Marlow's rigged character:", error);
  showToast("Marlow's character asset could not load.");
});

// The Archon has its own small slug body. It is visible whenever no host is
// occupied; it never becomes the host and keeps its own physical identity.
const slugRoot = new TransformNode("The Drifter Archon slug body", scene);
const slugShell = sphere("Archon slug shell", new Vector3(0, 0.48, 0), 0.92, materials.gold, 14);
slugShell.scaling.set(1.25, 0.72, 1.0);
slugShell.parent = slugRoot;
const slugUnderbody = sphere("Archon slug underbody", new Vector3(0, 0.17, 0), 0.64, materials.dark, 12);
slugUnderbody.scaling.set(1.35, 0.55, 1.0);
slugUnderbody.parent = slugRoot;
for (const side of [-1, 1]) {
  const stalk = cylinder("Archon sensory stalk", new Vector3(side * 0.22, 0.9, 0.12), 0.075, 0.42, materials.gold, 7);
  stalk.parent = slugRoot;
  const eye = sphere("Archon sensory eye", new Vector3(side * 0.22, 1.13, 0.12), 0.14, materials.dark, 8);
  eye.parent = slugRoot;
}
slugRoot.setEnabled(false);

const npcRoutine = {
  waypoints: [new Vector3(0, 0, 0), new Vector3(3.2, 0, 0.5), new Vector3(3.2, 0, 6), new Vector3(-2.8, 0, 6), new Vector3(-2.8, 0, 0), new Vector3(0, 0, 0)],
  // Start with a reachable patrol target so autonomy is observable from the
  // moment the resident enters the live scene.
  waypoint: 1,
  waitSeconds: 0.15,
  elapsed: 0,
  stepSeconds: 0,
};
let previousMarlowPosition = marlowRoot.position.clone();

// Named storefront identities will be assigned to selected modular facades as the
// town kit is customized; the old blockout buildings are intentionally retired.

// The imported town kit includes a timber water tower and working street props.

// Reuse the collection's authored desert vegetation and rock meshes rather
// than scattering more primitive placeholders across the landscape.
let frontierNatureReady = false;
async function buildFrontierNature() {
  const folder = `${import.meta.env.BASE_URL}assets/copperbluff/demo-reference/`;
  const loadTemplate = async (file: string) => {
    const imported = await SceneLoader.ImportMeshAsync("", folder, file, scene);
    const mesh = imported.meshes.find((item) => item.getTotalVertices() > 0) as Mesh | undefined;
    if (!mesh) throw new Error(`Copperbluff nature asset has no geometry: ${file}`);
    mesh.setEnabled(false);
    mesh.checkCollisions = false;
    return mesh;
  };
  const cactusTemplate = await loadTemplate("demo_desert_cactus.glb");
  const bushTemplate = await loadTemplate("demo_dry_bush.glb");
  const rockTemplate = await loadTemplate("demo_rock.glb");
  const place = (template: Mesh, name: string, x: number, z: number, scale: number, rotation: number, collide = false) => {
    const mesh = template.clone(name) as Mesh | null;
    if (!mesh) return;
    mesh.setEnabled(true);
    mesh.position.set(x, 0, z);
    mesh.scaling.set(scale, scale, scale);
    mesh.rotation.y = rotation;
    mesh.checkCollisions = collide;
    mesh.isPickable = false;
    mesh.metadata = { worldObjectId: `pimpala.booty-bay.environment.${name.replaceAll(" ", "-")}`, objectType: "environment", assetSource: "Copperbluff Main Street Kit" };
  };
  const cactusSpots = [[-17,5,1.1],[17,4,1.2],[-20,29,.85],[21,29,.9],[-5,54,1.3],[25,56,1.1],[-30,42,1.2],[31,8,1.1]] as const;
  cactusSpots.forEach((p,i) => place(cactusTemplate, `desert cactus ${i}`, p[0], p[1], p[2], i * 0.73));
  let ridgeCount = 0;
  let scrubCount = 0;
  for (let i = 0; i < 32; i++) {
    const angle = (i / 32) * Math.PI * 2;
    const radius = 34 + (i % 4) * 1.8;
    const x = Math.cos(angle) * radius;
    const z = 24 + Math.sin(angle) * radius * 0.88;
    // Leave two broad, legible approaches through the natural ridge: the
    // southern wagon road and the northern trail out of Booty Bay.
    if (Math.abs(x) < 11 && (z < 2 || z > 46)) continue;
    place(rockTemplate, `frontier ridge rock ${i}`, x, z, 3.0 + (i % 3) * 0.7, angle, true);
    ridgeCount++;
    if (i % 2 === 0) {
      place(bushTemplate, `dry bush ${i}`, x + Math.cos(angle) * 2.5, z + Math.sin(angle) * 2.5, 1.15 + (i % 3) * 0.18, angle + 0.4);
      scrubCount++;
    }
  }
  frontierNatureReady = true;
  console.info("Copperbluff desert environment loaded:", 8, "cacti,", ridgeCount, "ridge rocks and", scrubCount, "scrub meshes");
}
void buildFrontierNature().catch((error: unknown) => {
  console.error("Could not load Copperbluff desert environment:", error);
  showToast("Some frontier vegetation could not load.");
});

for (let i = 0; i < 7; i++) {
  const barrel = cylinder("saloon supply barrel", new Vector3(-16 + i * 1.1, 0.65, 14 + (i % 2) * 1.3), 0.9, 1.3, materials.wood, 10);
  barrel.rotation.z = (i % 2) * 0.08;
}

const toast = document.querySelector<HTMLElement>("#toast")!;
let toastTimer = 0;
function showToast(message: string) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

// First playable criminal-frontier loop: steal a rival depot with the Killdozer.
const killdozerGameplay = installKilldozerGameplay(scene, camera, showToast, touchControls);

// Keep the start transition idempotent and explicitly focus the canvas so
// keyboard controls work after the intro is dismissed, including browsers
// where pointer lock is unavailable or denied.
let frontierStarted = false;
function focusFrontierCanvas(captureMouse = true) {
  canvas.focus({ preventScroll: true });
  if (captureMouse && document.pointerLockElement !== canvas) {
    try {
      const request = canvas.requestPointerLock?.();
      if (request && typeof request.catch === "function") {
        void request.catch(() => {
          showToast("Mouse capture was blocked. Click the world to try again; WASD movement is still available.");
        });
      }
    } catch {
      showToast("Mouse capture is unavailable. Click the world to focus controls.");
    }
  }
}
function startFrontier() {
  if (frontierStarted) {
    focusFrontierCanvas();
    return;
  }
  frontierStarted = true;
  document.querySelector<HTMLElement>(".intro")!.classList.add("dismissed");
  document.body.classList.add("frontier-started");
  const touchLayout = window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 760;
  focusFrontierCanvas(!touchLayout && !isE2E);
  showToast("Booty Bay is a long way from anywhere. Enjoy the view.");
}
document.querySelector<HTMLButtonElement>("#enter")!.addEventListener("click", startFrontier);
canvas.addEventListener("click", () => {
  if (!frontierStarted) return;
  focusFrontierCanvas();
});
canvas.addEventListener("pointerdown", () => {
  if (frontierStarted) canvas.focus({ preventScroll: true });
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Shift") camera.speed = RUN_SPEED;
  if (event.key.toLowerCase() === "f") {
    if (identity.isSlugExposed) {
      const hostPoint = marlowRoot.position.add(new Vector3(0, 1, 0));
      if (Vector3.Distance(camera.position, hostPoint) > 3.8) {
        showToast("Marlow is too far away. Get closer to inhabit him.");
      } else {
        const result = identity.inhabit("npc.marlow");
        if (result.ok) {
          npcRoutine.waitSeconds = 0;
          slugRoot.setEnabled(false);
          marlowModelMeshes.forEach((mesh) => { mesh.isVisible = false; });
          showToast("You inhabit Marlow Finch. His memories, possessions and identity remain his own.");
        } else showToast("Marlow cannot be inhabited right now.");
      }
    } else {
      const result = identity.leaveHost();
      if (result.ok) {
        const exitOffset = new Vector3(-1.35, 0, 0);
        camera.position.copyFrom(marlowRoot.position.add(new Vector3(0, 1.8, 0)).add(exitOffset));
        camera.setTarget(camera.position.add(new Vector3(0, 0, 5)));
        marlowModelMeshes.forEach((mesh) => { mesh.isVisible = true; });
        slugRoot.setEnabled(true);
        showToast("You leave Marlow's body. His life continues; your slug body is separate.");
      }
    }
  }
  if (event.key.toLowerCase() === "e") {
    if (Vector3.Distance(camera.position, saloonEntrance) < 4.2) {
      saloonDoorsOpen = !saloonDoorsOpen;
      if (saloonDoorCollider) saloonDoorCollider.checkCollisions = !saloonDoorsOpen;
      animateSaloonDoors(saloonDoorsOpen);
      showToast(saloonDoorsOpen
        ? "The Loose Goose batwings swing wide. Come on in."
        : "The Loose Goose batwings settle back into place.");
      return;
    }

    // Look at a saloon fixture and press E for a contextual interaction.
    const hit = scene.pickWithRay(
      camera.getForwardRay(3.6),
      (mesh) => mesh.isPickable && mesh.metadata?.buildingId === "pimpala.booty-bay.loose-goose-saloon",
    );
    if (hit?.hit && hit.pickedMesh) {
      const label = hit.pickedMesh.name.toLowerCase();
      if (label.includes("piano")) showToast("The piano is a little out of tune. Somebody's been playing the same three songs.");
      else if (label.includes("card") || label.includes("table")) showToast("A card game is in progress. Buy-in: whatever the table agrees is worth something.");
      else if (label.includes("bar") || label.includes("counter")) showToast("The bar is open. The barkeep will arrive when we add the first saloon NPC.");
      else if (label.includes("door") || label.includes("batwing")) showToast("The batwings swing on their hinges. Step outside to close them.");
      else showToast(`You inspect ${hit.pickedMesh.name.replaceAll("_", " ")}.`);
    } else {
      showToast("Nothing close enough. Look at a saloon fixture or approach the doors.");
    }
  }
});
window.addEventListener("keyup", (event) => {
  if (event.key === "Shift") camera.speed = WALK_SPEED;
});
// Test-only diagnostics are available only when Vite is started with --mode e2e.
// They let browser smoke tests observe real camera state without changing normal play.
if (import.meta.env.MODE === "e2e") {
  window.__SPC_E2E__ = {
    getState: () => ({
      started: frontierStarted,
      camera: {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        rotationY: camera.rotation.y,
        rotationX: camera.rotation.x,
      },
      pointerLocked: document.pointerLockElement === canvas,
      saloonDoorsOpen,
      npcPosition: { x: marlowRoot.position.x, z: marlowRoot.position.z },
      slugBodyVisible: slugRoot.isEnabled(),
      hostBodyVisible: marlowRoot.isEnabled(),
      npcModelLoaded: marlowModelLoaded,
      npcAnimationNames: ["idle", ...marlowAnimationGroups.map((group) => /walk/i.test(group.name) ? "walk" : /run/i.test(group.name) ? "run" : group.name.toLowerCase())],
      hostDetailMeshes: marlowRoot.getChildMeshes(false).length,
      natureReady: frontierNatureReady,
      mountainRangeCount: voxelMountainRanges.length,
      voxelTerrain: { cells: frontierVoxelTerrain.cells, exposedFaces: frontierVoxelTerrain.exposedFaces, pitch: frontierVoxelTerrain.pitch, chunks: frontierVoxelTerrain.chunks.length },
      identity: identity.snapshot(),
      killdozer: killdozerGameplay.getState(),
    }),
    teleportToSaloon: () => {
      camera.position.copyFrom(new Vector3(saloonEntrance.x, 1.8, saloonEntrance.z - 1.5));
      camera.setTarget(new Vector3(saloonEntrance.x, 1.8, saloonEntrance.z + 5));
    },
    teleportToHost: () => {
      // Freeze the autonomous resident during this deterministic test fixture;
      // otherwise his patrol can move him out of interaction range mid-test.
      npcRoutine.waitSeconds = Number.POSITIVE_INFINITY;
      camera.position.copyFrom(new Vector3(marlowRoot.position.x, 1.8, marlowRoot.position.z - 2.4));
      // Keep the test fixture's heading deterministic: W advances toward +Z,
      // matching the frontier entry orientation regardless of prior camera state.
      camera.rotation.set(0, 0, 0);
      camera.setTarget(new Vector3(marlowRoot.position.x, 1.8, marlowRoot.position.z + 5));
    },
    inhabitHost: () => identity.inhabit("npc.marlow").ok,
    leaveHost: () => identity.leaveHost().ok,
    applyMouseLookDelta,
    recordHostMemory: (memory: string) => identity.recordHostMemory("npc.marlow", memory),
  };
}

document.addEventListener("pointerlockchange", () => {
  canvas.classList.toggle("locked", document.pointerLockElement === canvas);
});

let lastE2ERenderAt = 0;
engine.runRenderLoop(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
  const inhabited = identity.activeHost !== null;
  if (frontierStarted && (Math.abs(touchControls.moveX) > 0.02 || Math.abs(touchControls.moveY) > 0.02)) {
    const forward = camera.getDirection(Vector3.Forward());
    forward.y = 0;
    forward.normalize();
    const right = camera.getDirection(Vector3.Right());
    right.y = 0;
    right.normalize();
    const movement = right.scale(touchControls.moveX).add(forward.scale(-touchControls.moveY));
    if (movement.lengthSquared() > 1) movement.normalize();
    camera.position.addInPlace(movement.scale(camera.speed * 3.2 * dt));
  }

  if (inhabited) {
    // Player movement now drives the host's separate physical model.
    marlowRoot.position.set(camera.position.x, 0, camera.position.z);
    marlowRoot.rotation.y = camera.rotation.y;
    marlowRoot.setEnabled(true);
    slugRoot.setEnabled(false);
  } else {
    marlowRoot.setEnabled(true);
    // Deterministic autonomous routine: Marlow tends his doorway between
    // pauses. This runs locally without an LLM or network service.
    npcRoutine.elapsed += dt;
    if (npcRoutine.elapsed >= npcRoutine.waitSeconds) {
      const target = npcRoutine.waypoints[npcRoutine.waypoint];
      const dx = target.x - marlowRoot.position.x;
      const dz = target.z - marlowRoot.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.12) {
        npcRoutine.waypoint = (npcRoutine.waypoint + 1) % npcRoutine.waypoints.length;
        npcRoutine.elapsed = 0;
        npcRoutine.waitSeconds = 1.0 + (npcRoutine.waypoint % 3) * 0.65;
      } else {
        const travel = Math.min(distance, 1.25 * dt);
        marlowRoot.position.x += (dx / distance) * travel;
        marlowRoot.position.z += (dz / distance) * travel;
        marlowRoot.rotation.y = Math.atan2(dx, dz);
        npcRoutine.stepSeconds += dt;
      }
    }
    const moved = Vector3.DistanceSquared(previousMarlowPosition, marlowRoot.position) > 0.0004;
    setMarlowAnimation(moved ? "walk" : "idle");
    previousMarlowPosition.copyFrom(marlowRoot.position);
    if (marlowModelMeshes.length) marlowModelMeshes.forEach((mesh) => { mesh.isVisible = true; });
    slugRoot.position.set(camera.position.x, camera.position.y - 1.45, camera.position.z);
    slugRoot.rotation.y = camera.rotation.y;
    slugRoot.setEnabled(true);
  }

  substrateDiagnostic.update(dt);
  if (isE2E) {
    const now = performance.now();
    if (now - lastE2ERenderAt < 100) return;
    lastE2ERenderAt = now;
  }
  scene.render();
});
window.addEventListener("resize", () => engine.resize());

if (quality.freezeStaticAfterLoad) {
  // Defer one frame so initial meshes register, then freeze statics to cut per-frame matrix work.
  requestAnimationFrame(() => {
    const frozen = freezeStaticScene(scene);
    console.info("SPC static freeze:", frozen);
  });
  // Imported kits arrive later — freeze again after a short settle without touching animated nodes.
  window.setTimeout(() => {
    const frozen = freezeStaticScene(scene);
    console.info("SPC static freeze (post-assets):", frozen);
  }, 4000);
}

console.info("SPACE PIMP COMMANDER // PIMPALA FRONTIER // 0.1.0 // quality=" + quality.tier + " // backend=" + renderBackend);
