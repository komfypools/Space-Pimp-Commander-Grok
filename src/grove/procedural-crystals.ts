import { Mesh, MeshBuilder, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { crystalMaterial, makePbr } from "./materials";

export interface CrystalCluster {
  root: TransformNode;
  breakable: Mesh[];
}

export function createCrystalCluster(scene: Scene, position: Vector3, seed = 0): CrystalCluster {
  const root = new TransformNode(`crystals-${seed}`, scene);
  root.position.copyFrom(position);
  const breakable: Mesh[] = [];

  const mats = [
    crystalMaterial(scene, "#e8f6ff", `q-${seed}`, "#7ec8e8"),
    crystalMaterial(scene, "#b07ae0", `a-${seed}`, "#5a2a8a"),
    crystalMaterial(scene, "#e0a050", `am-${seed}`, "#8a5010"),
    crystalMaterial(scene, "#90e0c8", `aq-${seed}`, "#206050"),
  ];

  const base = MeshBuilder.CreateIcoSphere(`crystal-base-${seed}`, { radius: 1.1, subdivisions: 3 }, scene);
  base.parent = root;
  base.position.y = 0.35;
  base.scaling.set(1.4, 0.45, 1.4);
  base.material = makePbr(scene, `rock-base-${seed}`, "#3a3632", { roughness: 0.96 });
  base.metadata = { grovePart: "mineral-base", breakable: false };

  for (let i = 0; i < 32; i++) {
    const h = 1.6 + (i % 6) * 0.55 + (seed % 3) * 0.2;
    // Pointed crystal: tapered cylinder + tip
    const crystal = MeshBuilder.CreateCylinder(
      `crystal-${seed}-${i}`,
      {
        height: h,
        diameterTop: 0.02,
        diameterBottom: 0.42 - (i % 5) * 0.04,
        tessellation: 8,
        subdivisions: 5,
      },
      scene,
    );
    crystal.parent = root;
    const ang = (i / 32) * Math.PI * 2 + seed * 0.2;
    const dist = 0.2 + (i % 4) * 0.22;
    crystal.position.set(Math.cos(ang) * dist, h * 0.42, Math.sin(ang) * dist);
    crystal.rotation.x = ((i * 17) % 11) * 0.03 - 0.12;
    crystal.rotation.z = ((i * 13) % 9) * 0.04 - 0.15;
    crystal.material = mats[i % mats.length];
    crystal.metadata = { grovePart: "crystal", breakable: true, hp: 1, shard: true };
    breakable.push(crystal);
  }

  return { root, breakable };
}
