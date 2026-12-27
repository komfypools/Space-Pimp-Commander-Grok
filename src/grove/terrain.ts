import { Mesh, MeshBuilder, Scene, VertexData } from "@babylonjs/core";
import { makePbr, soilMaterial } from "./materials";

export interface GroveTerrain {
  ground: Mesh;
  dig: (worldX: number, worldZ: number, radius?: number) => number;
}

export function createGroveTerrain(scene: Scene): GroveTerrain {
  const ground = MeshBuilder.CreateGround(
    "grove-ground",
    { width: 140, height: 140, subdivisions: 192, updatable: true },
    scene,
  );
  ground.material = soilMaterial(scene);

  const positions = ground.getVerticesData("position")!;
  const uvs = ground.getVerticesData("uv");
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const z = positions[i + 2];
    const n =
      Math.sin(x * 0.07) * Math.cos(z * 0.06) * 2.4 +
      Math.sin(x * 0.02 + z * 0.03) * 4.5 +
      Math.sin((x + z) * 0.12) * 0.7 +
      Math.sin(x * 0.2) * Math.sin(z * 0.18) * 0.5;
    positions[i + 1] = n;
  }
  ground.updateVerticesData("position", positions);
  if (uvs) {
    for (let i = 0; i < uvs.length; i++) uvs[i] *= 8;
    ground.updateVerticesData("uv", uvs);
  }
  const indices = ground.getIndices()!;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  ground.updateVerticesData("normal", normals);
  ground.refreshBoundingInfo();
  ground.receiveShadows = true;
  ground.metadata = { grovePart: "terrain", diggable: true };

  const moss = makePbr(scene, "dig-moss", "#2a5a38", { roughness: 0.9 });

  function dig(worldX: number, worldZ: number, radius = 3.2): number {
    const pos = ground.getVerticesData("position");
    if (!pos) return 0;
    let hit = 0;
    for (let i = 0; i < pos.length; i += 3) {
      const dx = pos[i] - worldX;
      const dz = pos[i + 2] - worldZ;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < radius) {
        const falloff = 1 - d / radius;
        pos[i + 1] -= 1.6 * falloff * falloff;
        hit++;
      }
    }
    if (hit) {
      ground.updateVerticesData("position", pos);
      const ind = ground.getIndices()!;
      const nrm: number[] = [];
      VertexData.ComputeNormals(pos, ind, nrm);
      ground.updateVerticesData("normal", nrm);
      ground.refreshBoundingInfo();
      const scar = MeshBuilder.CreateSphere("dig-scar", { diameter: radius * 0.9, segments: 10 }, scene);
      scar.position.set(worldX, 0.05, worldZ);
      scar.scaling.y = 0.12;
      scar.material = moss;
    }
    return hit;
  }

  return { ground, dig };
}

export function scatterGroundCover(scene: Scene, shadowCasters: Mesh[]) {
  const pebbleMat = makePbr(scene, "pebble-hd", "#6a6460", { roughness: 0.92 });
  const litter = makePbr(scene, "litter-hd", "#3d5a28", { roughness: 0.88 });
  for (let i = 0; i < 160; i++) {
    const rock = MeshBuilder.CreateIcoSphere(`pebble-${i}`, { radius: 0.2 + (i % 7) * 0.08, subdivisions: 2 }, scene);
    rock.position.set((Math.random() - 0.5) * 100, 0.5, (Math.random() - 0.5) * 100);
    rock.scaling.y = 0.4 + Math.random() * 0.3;
    rock.material = i % 3 === 0 ? litter : pebbleMat;
    rock.metadata = { grovePart: "cover", breakable: true, hp: 1 };
    if (i % 5 === 0) shadowCasters.push(rock);
  }
}
