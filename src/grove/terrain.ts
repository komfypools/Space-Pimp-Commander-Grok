import { Mesh, MeshBuilder, Scene, VertexData, Vector3 } from "@babylonjs/core";
import { makePbr } from "./materials";

export interface GroveTerrain {
  ground: Mesh;
  dig: (worldX: number, worldZ: number, radius?: number) => number;
}

/**
 * Soft heightfield terrain with diggable vertex dents (lightweight stand-in until Vlox terrain is ported).
 * Returns number of vertices affected.
 */
export function createGroveTerrain(scene: Scene): GroveTerrain {
  const ground = MeshBuilder.CreateGround(
    "grove-ground",
    { width: 120, height: 120, subdivisions: 96, updatable: true },
    scene,
  );
  const mat = makePbr(scene, "grove-soil", "#3d4f32", { roughness: 0.95, metallic: 0.02 });
  const moss = makePbr(scene, "grove-moss", "#2f5a3c", { roughness: 0.88 });
  ground.material = mat;

  const positions = ground.getVerticesData("position")!;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const z = positions[i + 2];
    const n =
      Math.sin(x * 0.09) * Math.cos(z * 0.07) * 1.8 +
      Math.sin(x * 0.03 + z * 0.04) * 3.2 +
      Math.sin((x + z) * 0.15) * 0.45;
    positions[i + 1] = n;
  }
  ground.updateVerticesData("position", positions);
  ground.refreshBoundingInfo();
  // recompute normals
  const indices = ground.getIndices()!;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  ground.updateVerticesData("normal", normals);

  ground.metadata = { grovePart: "terrain", diggable: true };

  function dig(worldX: number, worldZ: number, radius = 2.5): number {
    const pos = ground.getVerticesData("position");
    if (!pos) return 0;
    let hit = 0;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i];
      const z = pos[i + 2];
      const dx = x - worldX;
      const dz = z - worldZ;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < radius) {
        const falloff = 1 - d / radius;
        pos[i + 1] -= 1.2 * falloff * falloff;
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
    }
    // swap to moss scar material briefly on a marker sphere
    const scar = MeshBuilder.CreateSphere("dig-scar", { diameter: radius * 0.8, segments: 6 }, scene);
    scar.position.set(worldX, -0.2, worldZ);
    scar.scaling.y = 0.15;
    scar.material = moss;
    scar.metadata = { grovePart: "scar", breakable: false };
    return hit;
  }

  return { ground, dig };
}

export function scatterGroundCover(scene: Scene) {
  const pebbleMat = makePbr(scene, "pebble", "#5a5650", { roughness: 0.9 });
  const leafMat = makePbr(scene, "litter", "#4a5c30", { roughness: 0.85 });
  for (let i = 0; i < 80; i++) {
    const rock = MeshBuilder.CreateSphere(`pebble-${i}`, { diameter: 0.3 + (i % 5) * 0.12, segments: 5 }, scene);
    rock.position.set((Math.random() - 0.5) * 90, 0.4, (Math.random() - 0.5) * 90);
    rock.scaling.y = 0.45;
    rock.material = i % 3 === 0 ? leafMat : pebbleMat;
    rock.metadata = { grovePart: "cover", breakable: true, hp: 1 };
  }
}
