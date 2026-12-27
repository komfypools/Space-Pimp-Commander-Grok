import { Mesh, MeshBuilder, Quaternion, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { makePbr } from "./materials";

export interface CrystalCluster {
  root: TransformNode;
  breakable: Mesh[];
}

/** Quartz / amethyst style shards — each crystal is independently breakable. */
export function createCrystalCluster(scene: Scene, position: Vector3, seed = 0): CrystalCluster {
  const root = new TransformNode(`crystals-${seed}`, scene);
  root.position.copyFrom(position);
  const breakable: Mesh[] = [];

  const quartz = makePbr(scene, `quartz-${seed}`, "#d9ecf5", { metallic: 0.15, roughness: 0.18, emissive: "#6a9bb0", emissiveIntensity: 0.15 });
  const amethyst = makePbr(scene, `amethyst-${seed}`, "#7b4aa8", { metallic: 0.12, roughness: 0.22, emissive: "#3b1d5c", emissiveIntensity: 0.25 });
  const amber = makePbr(scene, `amber-${seed}`, "#c98a3c", { metallic: 0.08, roughness: 0.28, emissive: "#6a3a10", emissiveIntensity: 0.12 });
  const mats = [quartz, amethyst, amber];

  const base = MeshBuilder.CreateSphere(`crystal-base-${seed}`, { diameter: 1.8, segments: 8 }, scene);
  base.parent = root;
  base.position.y = 0.25;
  base.scaling.y = 0.35;
  base.material = makePbr(scene, `rock-base-${seed}`, "#4a453f", { roughness: 0.95 });
  base.metadata = { grovePart: "mineral-base", breakable: false };

  for (let i = 0; i < 11; i++) {
    const h = 1.4 + (i % 5) * 0.45;
    const crystal = MeshBuilder.CreateCylinder(
      `crystal-${seed}-${i}`,
      { height: h, diameterTop: 0.05, diameterBottom: 0.35 - (i % 4) * 0.04, tessellation: 5 },
      scene,
    );
    crystal.parent = root;
    const ang = (i / 11) * Math.PI * 2;
    const dist = 0.25 + (i % 3) * 0.18;
    crystal.position.set(Math.cos(ang) * dist, h * 0.45, Math.sin(ang) * dist);
    crystal.rotation.x = (i % 3) * 0.12 - 0.1;
    crystal.rotation.z = ((i * 3) % 5) * 0.08 - 0.15;
    crystal.material = mats[i % mats.length];
    crystal.metadata = { grovePart: "crystal", breakable: true, hp: 1, shard: true };
    breakable.push(crystal);
  }

  return { root, breakable };
}
