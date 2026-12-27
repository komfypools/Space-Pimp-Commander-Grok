import { Mesh, MeshBuilder, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { foliageMaterial, makePbr } from "./materials";

export interface FungiCluster {
  root: TransformNode;
  breakable: Mesh[];
}

export function createFungiCluster(scene: Scene, position: Vector3, seed = 0): FungiCluster {
  const root = new TransformNode(`fungi-${seed}`, scene);
  root.position.copyFrom(position);
  const breakable: Mesh[] = [];

  const species = [
    { stem: "#d4c4a8", cap: "#7a2f7a", gill: "#f0e0d0", stemH: 1.8, capD: 2.6 },
    { stem: "#a89070", cap: "#d4452f", gill: "#f5d0a8", stemH: 2.5, capD: 1.9 },
    { stem: "#c8ddd0", cap: "#1f6f68", gill: "#e0f5ec", stemH: 1.3, capD: 3.2 },
    { stem: "#7a6550", cap: "#2a2a88", gill: "#d0d0f0", stemH: 3.1, capD: 2.2 },
    { stem: "#e8dcc8", cap: "#c43b6e", gill: "#ffe8f0", stemH: 2.0, capD: 2.4 },
  ];

  for (let i = 0; i < 6; i++) {
    const sp = species[(seed + i) % species.length];
    const ox = Math.cos((i / 6) * Math.PI * 2) * (1.1 + (i % 3) * 0.25);
    const oz = Math.sin((i / 6) * Math.PI * 2) * (1.1 + (i % 3) * 0.25);
    const stemMat = makePbr(scene, `stem-${seed}-${i}`, sp.stem, { roughness: 0.82 });
    const capMat = makePbr(scene, `cap-${seed}-${i}`, sp.cap, { roughness: 0.42, metallic: 0.1 });
    const gillMat = makePbr(scene, `gill-${seed}-${i}`, sp.gill, { roughness: 0.65 });

    const stem = MeshBuilder.CreateCylinder(
      `fungus-stem-${seed}-${i}`,
      { height: sp.stemH, diameterTop: 0.32, diameterBottom: 0.5, tessellation: 16, subdivisions: 2 },
      scene,
    );
    stem.parent = root;
    stem.position.set(ox, sp.stemH * 0.5, oz);
    stem.material = stemMat;
    stem.metadata = { grovePart: "fungus-stem", breakable: true, hp: 1 };

    // Domed cap = scaled sphere + underside disc
    const cap = MeshBuilder.CreateSphere(
      `fungus-cap-${seed}-${i}`,
      { diameter: sp.capD, segments: 24 },
      scene,
    );
    cap.parent = root;
    cap.position.set(ox, sp.stemH + sp.capD * 0.18, oz);
    cap.scaling.y = 0.42;
    cap.material = capMat;
    cap.metadata = { grovePart: "fungus-cap", breakable: true, hp: 1 };

    const gills = MeshBuilder.CreateCylinder(
      `fungus-gill-${seed}-${i}`,
      { height: 0.06, diameter: sp.capD * 0.88, tessellation: 24 },
      scene,
    );
    gills.parent = cap;
    gills.position.y = -0.32;
    gills.material = gillMat;
    gills.metadata = { grovePart: "fungus-gill", breakable: false };

    // Spot pattern on cap via small spheres
    for (let s = 0; s < 5; s++) {
      const spot = MeshBuilder.CreateSphere(`spot-${seed}-${i}-${s}`, { diameter: 0.18, segments: 6 }, scene);
      spot.parent = cap;
      const sa = (s / 5) * Math.PI * 2;
      spot.position.set(Math.cos(sa) * 0.35, 0.25, Math.sin(sa) * 0.35);
      spot.material = makePbr(scene, `spot-m-${seed}-${i}-${s}`, "#f2e6d8", { roughness: 0.5 });
      spot.metadata = { grovePart: "fungus-spot", breakable: false };
    }

    breakable.push(stem, cap);
  }

  const slime = foliageMaterial(scene, "#4ec49a", `slime-${seed}`);
  slime.emissiveColor.set(0.05, 0.15, 0.1);
  slime.emissiveIntensity = 0.25;
  for (let i = 0; i < 12; i++) {
    const dot = MeshBuilder.CreateSphere(`colony-${seed}-${i}`, { diameter: 0.2 + (i % 4) * 0.07, segments: 8 }, scene);
    dot.parent = root;
    dot.position.set((Math.random() - 0.5) * 3.5, 0.06, (Math.random() - 0.5) * 3.5);
    dot.scaling.y = 0.3;
    dot.material = slime;
    dot.metadata = { grovePart: "colony", breakable: true, hp: 1 };
    breakable.push(dot);
  }

  return { root, breakable };
}
