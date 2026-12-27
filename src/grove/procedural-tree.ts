import { Mesh, MeshBuilder, Scene, TransformNode, Vector3, Curve3 } from "@babylonjs/core";
import { barkMaterial, foliageMaterial } from "./materials";

export interface GroveTree {
  root: TransformNode;
  breakable: Mesh[];
  shadowCasters: Mesh[];
}

function branchTube(
  scene: Scene,
  name: string,
  points: Vector3[],
  radius: number,
  tess: number,
  mat: ReturnType<typeof barkMaterial>,
): Mesh {
  const curve = Curve3.CreateCatmullRomSpline(points, 12, false);
  const path = curve.getPoints();
  const mesh = MeshBuilder.CreateTube(
    name,
    { path, radius, tessellation: Math.max(tess, 12), cap: 3, updatable: false },
    scene,
  );
  mesh.material = mat;
  return mesh;
}

/** High-detail hero canopy tree — dense tubes, layered foliage cards/spheres. */
export function createHeroTree(scene: Scene, position: Vector3, scale = 1): GroveTree {
  const root = new TransformNode("hero-tree", scene);
  root.position.copyFrom(position);
  root.scaling.setAll(scale);

  const bark = barkMaterial(scene, "hero-bark");
  const leafA = foliageMaterial(scene, "#1a6b3c", "hero-leaf-a");
  const leafB = foliageMaterial(scene, "#2f8f55", "hero-leaf-b");
  const leafC = foliageMaterial(scene, "#0d4a3a", "hero-leaf-c");
  const leaves = [leafA, leafB, leafC];

  const breakable: Mesh[] = [];
  const shadowCasters: Mesh[] = [];

  // Multi-segment trunk with high tessellation
  const trunkHeights = [3.5, 4.2, 5.0, 5.5, 5.0, 4.2, 3.5, 2.8, 2.0];
  let y = 0;
  let radius = 2.8;
  for (let i = 0; i < trunkHeights.length; i++) {
    const h = trunkHeights[i];
    const topR = radius * 0.82;
    const seg = MeshBuilder.CreateCylinder(
      `hero-trunk-${i}`,
      {
        height: h,
        diameterTop: topR * 2,
        diameterBottom: radius * 2,
        tessellation: 64,
        subdivisions: 8,
      },
      scene,
    );
    seg.position.y = y + h * 0.5;
    seg.parent = root;
    seg.material = bark;
    seg.metadata = { grovePart: "trunk", breakable: i >= 6, structural: true, hp: 4 };
    if (i >= 6) breakable.push(seg);
    shadowCasters.push(seg);
    y += h * 0.94;
    radius = topR;
  }
  const canopyBase = y;

  // Buttress roots
  for (let r = 0; r < 8; r++) {
    const ang = (r / 8) * Math.PI * 2;
    const pts = [
      new Vector3(Math.cos(ang) * 0.8, 0.2, Math.sin(ang) * 0.8),
      new Vector3(Math.cos(ang) * 2.4, 1.2, Math.sin(ang) * 2.4),
      new Vector3(Math.cos(ang) * 4.2, 0.4, Math.sin(ang) * 4.2),
      new Vector3(Math.cos(ang) * 5.5, 0.05, Math.sin(ang) * 5.5),
    ];
    const rootMesh = branchTube(scene, `buttress-${r}`, pts, 0.55 - r * 0.02, 16, bark);
    rootMesh.parent = root;
    rootMesh.metadata = { grovePart: "trunk", breakable: false };
    shadowCasters.push(rootMesh);
  }

  // Major limbs + dense sub-branches + foliage
  let branchIdx = 0;
  for (let ring = 0; ring < 10; ring++) {
    const count = 9 + ring;
    for (let b = 0; b < count; b++) {
      const ang = (b / count) * Math.PI * 2 + ring * 0.35;
      const elev = 0.25 + ring * 0.05;
      const len = 7.5 - ring * 0.7;
      const baseY = canopyBase - 14 + ring * 2.3;
      const start = new Vector3(Math.cos(ang) * 1.3, baseY, Math.sin(ang) * 1.3);
      const mid = new Vector3(Math.cos(ang) * (2 + len * 0.45), baseY + elev * len * 0.5, Math.sin(ang) * (2 + len * 0.45));
      const end = new Vector3(Math.cos(ang) * (2.2 + len), baseY + elev * len * 0.15 - 0.8, Math.sin(ang) * (2.2 + len));
      const limb = branchTube(scene, `limb-${branchIdx}`, [start, mid, end], 0.42 - ring * 0.04, 10, bark);
      limb.parent = root;
      limb.metadata = { grovePart: "branch", breakable: true, hp: 2 };
      breakable.push(limb);
      shadowCasters.push(limb);

      // Sub twigs
      for (let t = 0; t < 5; t++) {
        const tAng = ang + (t - 1) * 0.4;
        const twStart = Vector3.Lerp(mid, end, 0.3 + t * 0.2);
        const twEnd = twStart.add(
          new Vector3(Math.cos(tAng) * 2.2, 0.8 - t * 0.3, Math.sin(tAng) * 2.2),
        );
        const twig = branchTube(scene, `twig-${branchIdx}-${t}`, [twStart, twEnd], 0.08, 6, bark);
        twig.parent = root;
        twig.metadata = { grovePart: "branch", breakable: true, hp: 1 };
        breakable.push(twig);
      }

      // Foliage cloud along limb
      for (let f = 0; f < 12; f++) {
        const fp = Vector3.Lerp(mid, end, f / 11);
        const fol = MeshBuilder.CreateIcoSphere(
          `fol-${branchIdx}-${f}`,
          { radius: 0.9 + (f % 4) * 0.28, subdivisions: 4 },
          scene,
        );
        fol.parent = root;
        fol.position.copyFrom(fp);
        fol.position.y += 0.6;
        fol.scaling.set(1.3, 0.85, 1.3);
        fol.material = leaves[f % leaves.length];
        fol.metadata = { grovePart: "foliage", breakable: true, hp: 1 };
        breakable.push(fol);
        if (f % 2 === 0) shadowCasters.push(fol);
      }
      branchIdx++;
    }
  }

  // Dense upper crown
  for (let c = 0; c < 64; c++) {
    const a = (c / 64) * Math.PI * 2;
    const crown = MeshBuilder.CreateIcoSphere(`crown-${c}`, { radius: 1.6 + (c % 5) * 0.25, subdivisions: 4 }, scene);
    crown.parent = root;
    crown.position.set(Math.cos(a) * (2.5 + (c % 3)), canopyBase + 1.5 + (c % 5) * 0.55, Math.sin(a) * (2.5 + (c % 3)));
    crown.material = leaves[c % leaves.length];
    crown.metadata = { grovePart: "foliage", breakable: true, hp: 1 };
    breakable.push(crown);
  }

  return { root, breakable, shadowCasters };
}

export function createGroveTree(scene: Scene, position: Vector3, scale: number): GroveTree {
  const root = new TransformNode("grove-tree", scene);
  root.position.copyFrom(position);
  root.scaling.setAll(scale);
  const bark = barkMaterial(scene, `gt-bark-${position.x.toFixed(1)}`);
  const leaf = foliageMaterial(scene, "#226b40", `gt-leaf-${position.z.toFixed(1)}`);
  const breakable: Mesh[] = [];
  const shadowCasters: Mesh[] = [];

  const trunk = MeshBuilder.CreateCylinder(
    "gt-trunk",
    { height: 10, diameterTop: 0.45, diameterBottom: 1.4, tessellation: 32, subdivisions: 5 },
    scene,
  );
  trunk.position.y = 5;
  trunk.parent = root;
  trunk.material = bark;
  trunk.metadata = { grovePart: "trunk", breakable: false };
  shadowCasters.push(trunk);

  for (let i = 0; i < 12; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const pts = [
      new Vector3(Math.cos(ang) * 0.5, 5 + i * 0.35, Math.sin(ang) * 0.5),
      new Vector3(Math.cos(ang) * 2.2, 6 + i * 0.2, Math.sin(ang) * 2.2),
      new Vector3(Math.cos(ang) * 3.8, 5.2, Math.sin(ang) * 3.8),
    ];
    const br = branchTube(scene, `gt-br-${i}`, pts, 0.16, 8, bark);
    br.parent = root;
    br.metadata = { grovePart: "branch", breakable: true, hp: 1 };
    breakable.push(br);
    for (let f = 0; f < 8; f++) {
      const fol = MeshBuilder.CreateIcoSphere(`gt-fol-${i}-${f}`, { radius: 0.95 + (f%3)*0.15, subdivisions: 3 }, scene);
      fol.parent = root;
      fol.position.set(Math.cos(ang) * (2 + f * 0.5), 5.5 + f * 0.2, Math.sin(ang) * (2 + f * 0.5));
      fol.material = leaf;
      fol.metadata = { grovePart: "foliage", breakable: true, hp: 1 };
      breakable.push(fol);
    }
  }
  return { root, breakable, shadowCasters };
}
