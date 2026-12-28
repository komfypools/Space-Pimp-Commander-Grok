/**
 * Bridge: @dgreenheck/ez-tree (Three.js procedural trees) → Babylon.js meshes.
 * Library: https://github.com/dgreenheck/ez-tree (MIT)
 */
import { Mesh, Scene, PBRMaterial, Color3, VertexData, Vector3 } from "@babylonjs/core";
import { Tree, TreePreset } from "@dgreenheck/ez-tree";

export type EzPresetName = keyof typeof TreePreset;

function meshFromArrays(
  scene: Scene,
  name: string,
  verts: number[],
  normals: number[],
  indices: number[],
  uvs: number[],
  color: Color3,
  roughGreen = false,
): Mesh {
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  // ez-tree / Three use Y-up same as Babylon
  vd.positions = verts.slice();
  if (normals.length === verts.length) vd.normals = normals.slice();
  vd.indices = indices.slice();
  if (uvs.length >= (verts.length / 3) * 2) vd.uvs = uvs.slice();
  vd.applyToMesh(mesh, true);

  const mat = new PBRMaterial(name + "-mat", scene);
  mat.albedoColor = color;
  mat.metallic = 0.02;
  mat.roughness = roughGreen ? 0.78 : 0.88;
  mat.twoSidedLighting = true;
  mesh.material = mat;
  return mesh;
}

export interface EzTreeResult {
  root: Mesh;
  branches: Mesh;
  leaves: Mesh;
  breakable: Mesh[];
  shadowCasters: Mesh[];
  preset: string;
  triangleEstimate: number;
}

/** Generate one high-detail procedural tree via ez-tree, convert to Babylon. */
export function createEzTree(
  scene: Scene,
  position: Vector3,
  opts?: {
    preset?: EzPresetName;
    seed?: number;
    scale?: number;
    /** Push mesh density: higher sections/segments/leaf count */
    quality?: "high" | "ultra";
  },
): EzTreeResult {
  const presetName = (opts?.preset ?? "Oak Large") as string;
  const quality = opts?.quality ?? "high";
  const scale = opts?.scale ?? 1;

  const tree = new Tree();
  // Start from preset if available
  const presets = TreePreset as Record<string, object>;
  if (presets[presetName]) {
    tree.loadFromJson(presets[presetName] as any);
  } else if (presets["Oak Large"]) {
    tree.loadFromJson(presets["Oak Large"] as any);
  }
  tree.options.seed = opts?.seed ?? Math.floor(Math.random() * 1e9);

  // Boost geometric detail
  const secBoost = quality === "ultra" ? 1.6 : 1.25;
  const leafBoost = quality === "ultra" ? 2.2 : 1.5;
  const br = tree.options.branch;
  for (const k of [0, 1, 2, 3] as const) {
    if (br.sections?.[k] != null) br.sections[k] = Math.min(24, Math.ceil(br.sections[k] * secBoost));
    if (br.segments?.[k] != null) br.segments[k] = Math.min(16, Math.ceil(br.segments[k] * secBoost));
  }
  tree.options.leaves.count = Math.min(12000, Math.ceil((tree.options.leaves.count || 2000) * leafBoost));
  tree.options.bark.flatShading = false;
  tree.options.bark.textured = true;

  tree.generate();

  const barkColor = new Color3(0.42, 0.28, 0.16);
  const leafColor = new Color3(0.18, 0.48, 0.22);

  const branches = meshFromArrays(
    scene,
    `ez-branches-${presetName}-${tree.options.seed}`,
    tree.branches.verts,
    tree.branches.normals,
    tree.branches.indices,
    tree.branches.uvs,
    barkColor,
  );
  const leaves = meshFromArrays(
    scene,
    `ez-leaves-${presetName}-${tree.options.seed}`,
    tree.leaves.verts,
    tree.leaves.normals,
    tree.leaves.indices,
    tree.leaves.uvs,
    leafColor,
    true,
  );

  const root = new Mesh(`ez-tree-${presetName}-${tree.options.seed}`, scene);
  branches.parent = root;
  leaves.parent = root;
  root.position.copyFrom(position);
  root.scaling.setAll(scale);

  branches.metadata = { grovePart: "trunk", breakable: false, lib: "ez-tree", preset: presetName };
  leaves.metadata = { grovePart: "foliage", breakable: true, hp: 2, lib: "ez-tree", preset: presetName };

  const tri =
    Math.floor(tree.branches.indices.length / 3) + Math.floor(tree.leaves.indices.length / 3);

  return {
    root,
    branches,
    leaves,
    breakable: [leaves],
    shadowCasters: [branches, leaves],
    preset: presetName,
    triangleEstimate: tri,
  };
}

export function listEzPresets(): string[] {
  return Object.keys(TreePreset);
}
