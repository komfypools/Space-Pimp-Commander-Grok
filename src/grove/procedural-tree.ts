import {
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { makePbr } from "./materials";

export type TreePartKind = "trunk" | "branch" | "foliage";

export interface GroveTree {
  root: TransformNode;
  breakable: Mesh[];
}

/**
 * Hero alien redwood-analogue: tapered trunk segments + layered branches + foliage clusters.
 * Parts are separate meshes with metadata for interaction/destruction.
 */
export function createHeroTree(scene: Scene, position: Vector3, scale = 1): GroveTree {
  const root = new TransformNode("hero-tree", scene);
  root.position.copyFrom(position);
  root.scaling.setAll(scale);

  const bark = makePbr(scene, "tree-bark", "#3b2416", { roughness: 0.92, metallic: 0.02 });
  bark.bumpTexture = null;
  const heartwood = makePbr(scene, "tree-heart", "#5a3822", { roughness: 0.8 });
  const foliage = makePbr(scene, "tree-foliage", "#1f5c3a", { roughness: 0.78 });
  const foliageTip = makePbr(scene, "tree-foliage-tip", "#3d8f55", { roughness: 0.7 });
  // subtle alien teal undertone on secondary canopy
  const alienCanopy = makePbr(scene, "tree-alien-canopy", "#2a6b58", { roughness: 0.75, emissive: "#0a2a22", emissiveIntensity: 0.08 });

  const breakable: Mesh[] = [];

  // Trunk stack
  const trunkHeights = [4.2, 5.5, 6.2, 5.8, 4.5, 3.2];
  let y = 0;
  let radius = 2.4;
  for (let i = 0; i < trunkHeights.length; i++) {
    const h = trunkHeights[i];
    const topR = radius * 0.78;
    const seg = MeshBuilder.CreateCylinder(
      `trunk-${i}`,
      { height: h, diameterTop: topR * 2, diameterBottom: radius * 2, tessellation: 18, subdivisions: 2 },
      scene,
    );
    seg.position.y = y + h * 0.5;
    seg.parent = root;
    seg.material = i === 0 ? bark : heartwood;
    seg.metadata = { grovePart: "trunk" as TreePartKind, breakable: i >= 3, structural: true, hp: 3 + i };
    if (i >= 3) breakable.push(seg);
    // Root flares
    if (i === 0) {
      for (let r = 0; r < 5; r++) {
        const rootMesh = MeshBuilder.CreateCylinder(
          `root-flare-${r}`,
          { height: 2.2, diameterTop: 0.5, diameterBottom: 1.6, tessellation: 10 },
          scene,
        );
        const ang = (r / 5) * Math.PI * 2;
        rootMesh.position.set(Math.cos(ang) * 2.1, 0.9, Math.sin(ang) * 2.1);
        rootMesh.rotation.z = Math.cos(ang) * 0.45;
        rootMesh.rotation.x = Math.sin(ang) * 0.45;
        rootMesh.parent = root;
        rootMesh.material = bark;
        rootMesh.metadata = { grovePart: "trunk", breakable: false, structural: true };
      }
    }
    y += h * 0.92;
    radius = topR;
  }

  const canopyY = y;

  // Primary branches
  for (let b = 0; b < 14; b++) {
    const ang = (b / 14) * Math.PI * 2 + (b % 3) * 0.2;
    const elev = 0.35 + (b % 5) * 0.08;
    const len = 6 + (b % 4) * 1.4;
    const branch = MeshBuilder.CreateCylinder(
      `branch-${b}`,
      { height: len, diameterTop: 0.18, diameterBottom: 0.55, tessellation: 8 },
      scene,
    );
    branch.parent = root;
    const midY = canopyY - 8 + (b % 6) * 1.8;
    branch.position.set(Math.cos(ang) * 1.2, midY, Math.sin(ang) * 1.2);
    branch.rotation.z = Math.PI / 2 - elev;
    branch.rotation.y = ang;
    branch.material = bark;
    branch.metadata = { grovePart: "branch" as TreePartKind, breakable: true, hp: 2 };
    breakable.push(branch);

    // Foliage clusters along branch
    for (let f = 0; f < 3; f++) {
      const cluster = MeshBuilder.CreateSphere(
        `foliage-${b}-${f}`,
        { diameter: 2.4 + (f % 2), segments: 10 },
        scene,
      );
      cluster.parent = branch;
      cluster.position.set(0, -len * 0.15 + f * (len * 0.28), 0);
      cluster.scaling.set(1.1 + f * 0.1, 0.7, 1.1 + f * 0.05);
      cluster.material = f === 2 ? foliageTip : b % 3 === 0 ? alienCanopy : foliage;
      cluster.metadata = { grovePart: "foliage" as TreePartKind, breakable: true, hp: 1 };
      breakable.push(cluster);
    }
  }

  // Upper crown
  for (let c = 0; c < 8; c++) {
    const crown = MeshBuilder.CreateSphere(`crown-${c}`, { diameter: 4.5 - c * 0.25, segments: 12 }, scene);
    crown.parent = root;
    const a = (c / 8) * Math.PI * 2;
    crown.position.set(Math.cos(a) * 1.5, canopyY + 1.5 + (c % 3) * 0.8, Math.sin(a) * 1.5);
    crown.material = c % 2 ? foliageTip : alienCanopy;
    crown.metadata = { grovePart: "foliage", breakable: true, hp: 1 };
    breakable.push(crown);
  }

  return { root, breakable };
}

/** Smaller background trees for depth (fewer breakables). */
export function createGroveTree(scene: Scene, position: Vector3, scale: number): GroveTree {
  const root = new TransformNode("grove-tree", scene);
  root.position.copyFrom(position);
  root.scaling.setAll(scale);
  const bark = makePbr(scene, `gt-bark-${scale}`, "#2f1c12", { roughness: 0.9 });
  const leaf = makePbr(scene, `gt-leaf-${scale}`, "#245c38", { roughness: 0.8 });
  const breakable: Mesh[] = [];

  const trunk = MeshBuilder.CreateCylinder("gt-trunk", { height: 8, diameterTop: 0.5, diameterBottom: 1.3, tessellation: 12 }, scene);
  trunk.position.y = 4;
  trunk.parent = root;
  trunk.material = bark;
  trunk.metadata = { grovePart: "trunk", breakable: false };

  for (let i = 0; i < 5; i++) {
    const br = MeshBuilder.CreateCylinder(`gt-br-${i}`, { height: 3.2, diameterTop: 0.1, diameterBottom: 0.28, tessellation: 6 }, scene);
    const ang = (i / 5) * Math.PI * 2;
    br.parent = root;
    br.position.set(Math.cos(ang) * 0.6, 5 + i * 0.4, Math.sin(ang) * 0.6);
    br.rotation.z = 1.1;
    br.rotation.y = ang;
    br.material = bark;
    br.metadata = { grovePart: "branch", breakable: true, hp: 1 };
    breakable.push(br);

    const fol = MeshBuilder.CreateSphere(`gt-fol-${i}`, { diameter: 2.6, segments: 8 }, scene);
    fol.parent = br;
    fol.position.y = -1.2;
    fol.material = leaf;
    fol.metadata = { grovePart: "foliage", breakable: true, hp: 1 };
    breakable.push(fol);
  }
  return { root, breakable };
}
