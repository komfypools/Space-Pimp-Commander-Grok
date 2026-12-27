import { Mesh, MeshBuilder, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { makePbr } from "./materials";

export interface FungiCluster {
  root: TransformNode;
  breakable: Mesh[];
}

/** Distinct alien fungi: separable stem + cap (and optional gill disc). */
export function createFungiCluster(scene: Scene, position: Vector3, seed = 0): FungiCluster {
  const root = new TransformNode(`fungi-${seed}`, scene);
  root.position.copyFrom(position);
  const breakable: Mesh[] = [];

  const species = [
    { stem: "#c4b49a", cap: "#6b2d6b", gill: "#e8d5c4", stemH: 1.6, capD: 2.2 },
    { stem: "#8f7a62", cap: "#c94b3a", gill: "#f0c9a0", stemH: 2.2, capD: 1.6 },
    { stem: "#b8cfc0", cap: "#2f6f6a", gill: "#d7ece4", stemH: 1.1, capD: 2.8 },
    { stem: "#6e5a48", cap: "#3a3a78", gill: "#cfcfe8", stemH: 2.8, capD: 1.9 },
  ];

  for (let i = 0; i < 4; i++) {
    const sp = species[(seed + i) % species.length];
    const ox = ((i % 2) * 2 - 0.5) * 0.9 + (i * 0.15);
    const oz = (Math.floor(i / 2) * 2 - 0.5) * 0.9;
    const stemMat = makePbr(scene, `stem-mat-${seed}-${i}`, sp.stem, { roughness: 0.85 });
    const capMat = makePbr(scene, `cap-mat-${seed}-${i}`, sp.cap, { roughness: 0.55, metallic: 0.08 });
    const gillMat = makePbr(scene, `gill-mat-${seed}-${i}`, sp.gill, { roughness: 0.7 });

    const stem = MeshBuilder.CreateCylinder(
      `fungus-stem-${seed}-${i}`,
      { height: sp.stemH, diameterTop: 0.28, diameterBottom: 0.42, tessellation: 10 },
      scene,
    );
    stem.parent = root;
    stem.position.set(ox, sp.stemH * 0.5, oz);
    stem.material = stemMat;
    stem.metadata = { grovePart: "fungus-stem", breakable: true, hp: 1, pairId: `${seed}-${i}` };

    const cap = MeshBuilder.CreateSphere(
      `fungus-cap-${seed}-${i}`,
      { diameter: sp.capD, segments: 12 },
      scene,
    );
    cap.parent = root;
    cap.position.set(ox, sp.stemH + sp.capD * 0.22, oz);
    cap.scaling.y = 0.45;
    cap.material = capMat;
    cap.metadata = { grovePart: "fungus-cap", breakable: true, hp: 1, pairId: `${seed}-${i}` };

    const gills = MeshBuilder.CreateCylinder(
      `fungus-gill-${seed}-${i}`,
      { height: 0.08, diameter: sp.capD * 0.85, tessellation: 16 },
      scene,
    );
    gills.parent = cap;
    gills.position.y = -0.35;
    gills.material = gillMat;
    gills.metadata = { grovePart: "fungus-gill", breakable: false };

    breakable.push(stem, cap);
  }

  // Colony dots on ground
  const slime = makePbr(scene, `slime-${seed}`, "#5fa88a", { roughness: 0.4, emissive: "#1a4034", emissiveIntensity: 0.2 });
  for (let i = 0; i < 6; i++) {
    const dot = MeshBuilder.CreateSphere(`colony-${seed}-${i}`, { diameter: 0.25 + (i % 3) * 0.08, segments: 6 }, scene);
    dot.parent = root;
    dot.position.set((i - 2.5) * 0.35, 0.08, ((i * 17) % 5) * 0.2 - 0.4);
    dot.scaling.y = 0.35;
    dot.material = slime;
    dot.metadata = { grovePart: "colony", breakable: true, hp: 1 };
    breakable.push(dot);
  }

  return { root, breakable };
}
