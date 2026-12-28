/**
 * Procedural radiolaria-style silica skeleton for Babylon.js.
 * Geodesic outer lattice (edge tubes) + radial spines + inner core.
 * Goal: dense, non-cartoony micro organism geometry with real triangle budgets.
 */
import {
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  StandardMaterial,
  Vector3,
  VertexBuffer,
} from "@babylonjs/core";

export type RadiolariaQuality = "dense" | "ultra";

export interface RadiolariaResult {
  root: Mesh;
  triangleCount: number;
  vertexCount: number;
  spineCount: number;
  edgeCount: number;
  quality: RadiolariaQuality;
}

function icosahedronVertices(): Vector3[] {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  return raw.map(([x, y, z]) => new Vector3(x, y, z).normalize());
}

function icosahedronFaces(): number[][] {
  return [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
}

function midpointKey(a: number, b: number): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

/** Subdivide unit icosphere; returns verts + unique undirected edges. */
function buildGeodesic(subdiv: number): { verts: Vector3[]; edges: [number, number][] } {
  let verts = icosahedronVertices();
  let faces = icosahedronFaces();
  const cache = new Map<string, number>();

  const mid = (i: number, j: number): number => {
    const key = midpointKey(i, j);
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const m = verts[i].add(verts[j]).normalize();
    const idx = verts.length;
    verts.push(m);
    cache.set(key, idx);
    return idx;
  };

  for (let s = 0; s < subdiv; s++) {
    const next: number[][] = [];
    cache.clear();
    for (const [a, b, c] of faces) {
      const ab = mid(a, b);
      const bc = mid(b, c);
      const ca = mid(c, a);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    faces = next;
  }

  const edgeSet = new Set<string>();
  const edges: [number, number][] = [];
  for (const [a, b, c] of faces) {
    for (const [i, j] of [[a, b], [b, c], [c, a]] as [number, number][]) {
      const k = midpointKey(i, j);
      if (!edgeSet.has(k)) {
        edgeSet.add(k);
        edges.push([i, j]);
      }
    }
  }
  return { verts, edges };
}

function makeSilicaMat(scene: Scene, name: string, opts: {
  albedo: Color3;
  metallic?: number;
  roughness?: number;
  emissive?: Color3;
  alpha?: number;
}): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = opts.albedo;
  m.metallic = opts.metallic ?? 0.15;
  m.roughness = opts.roughness ?? 0.22;
  m.emissiveColor = opts.emissive ?? new Color3(0.02, 0.05, 0.08);
  if (opts.alpha !== undefined && opts.alpha < 1) {
    m.alpha = opts.alpha;
    m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
  }
  m.environmentIntensity = 1.1;
  return m;
}

function tubeBetween(
  scene: Scene,
  name: string,
  a: Vector3,
  b: Vector3,
  radius: number,
  tess: number,
  mat: PBRMaterial,
): Mesh {
  const path = [a.clone(), b.clone()];
  const tube = MeshBuilder.CreateTube(
    name,
    { path, radius, tessellation: tess, updatable: false },
    scene,
  );
  tube.material = mat;
  tube.isPickable = false;
  tube.freezeWorldMatrix();
  return tube;
}

function spineMesh(
  scene: Scene,
  name: string,
  origin: Vector3,
  dir: Vector3,
  length: number,
  baseR: number,
  tipR: number,
  tess: number,
  mat: PBRMaterial,
): Mesh {
  const cyl = MeshBuilder.CreateCylinder(
    name,
    {
      height: length,
      diameterTop: tipR * 2,
      diameterBottom: baseR * 2,
      tessellation: tess,
      updatable: false,
    },
    scene,
  );
  const mid = origin.add(dir.scale(length * 0.5));
  cyl.position.copyFrom(mid);
  const up = Vector3.Up();
  if (Math.abs(Vector3.Dot(up, dir)) > 0.999) {
    cyl.rotation.x = dir.y < 0 ? Math.PI : 0;
  } else {
    const axis = Vector3.Cross(up, dir).normalize();
    const angle = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(up, dir))));
    cyl.rotate(axis, angle);
  }
  cyl.material = mat;
  cyl.isPickable = false;
  cyl.freezeWorldMatrix();
  return cyl;
}

export function createRadiolaria(
  scene: Scene,
  quality: RadiolariaQuality = "dense",
): RadiolariaResult {
  const subdiv = quality === "ultra" ? 4 : 3;
  const tubeTess = quality === "ultra" ? 10 : 8;
  const spineTess = quality === "ultra" ? 10 : 8;
  const tubeRadius = quality === "ultra" ? 0.018 : 0.022;
  const spineEvery = quality === "ultra" ? 1 : 2;
  const scale = 2.4;

  const { verts, edges } = buildGeodesic(subdiv);
  const root = new Mesh(`radiolaria_${quality}`, scene);

  const latticeMat = makeSilicaMat(scene, "silicaLattice", {
    albedo: new Color3(0.72, 0.86, 0.95),
    metallic: 0.35,
    roughness: 0.18,
    emissive: new Color3(0.03, 0.08, 0.14),
  });

  const spineMat = makeSilicaMat(scene, "silicaSpine", {
    albedo: new Color3(0.85, 0.92, 1.0),
    metallic: 0.25,
    roughness: 0.28,
    emissive: new Color3(0.04, 0.1, 0.16),
  });

  const coreMat = makeSilicaMat(scene, "silicaCore", {
    albedo: new Color3(0.15, 0.45, 0.55),
    metallic: 0.05,
    roughness: 0.35,
    emissive: new Color3(0.08, 0.35, 0.42),
    alpha: 0.92,
  });

  let edgeCount = 0;
  for (let i = 0; i < edges.length; i++) {
    const [ia, ib] = edges[i];
    const a = verts[ia].scale(scale);
    const b = verts[ib].scale(scale);
    const tube = tubeBetween(scene, `edge_${i}`, a, b, tubeRadius * scale * 0.42, tubeTess, latticeMat);
    tube.parent = root;
    edgeCount++;
  }

  let spineCount = 0;
  for (let i = 0; i < verts.length; i += spineEvery) {
    const dir = verts[i].clone().normalize();
    const origin = dir.scale(scale * 0.98);
    const len = scale * (0.35 + (i % 5) * 0.04);
    const baseR = tubeRadius * scale * 0.55;
    const tipR = tubeRadius * scale * 0.08;
    const spine = spineMesh(scene, `spine_${i}`, origin, dir, len, baseR, tipR, spineTess, spineMat);
    spine.parent = root;
    spineCount++;
  }

  for (let i = 1; i < verts.length; i += spineEvery * 3) {
    const dir = verts[i].clone().normalize();
    const origin = dir.scale(scale * 0.98);
    const len = scale * 0.18;
    const spine = spineMesh(
      scene,
      `spine_s_${i}`,
      origin,
      dir,
      len,
      tubeRadius * scale * 0.35,
      tubeRadius * scale * 0.06,
      Math.max(6, spineTess - 2),
      spineMat,
    );
    spine.parent = root;
    spineCount++;
  }

  const core = MeshBuilder.CreateIcoSphere(
    "core",
    { radius: scale * 0.55, subdivisions: quality === "ultra" ? 4 : 3 },
    scene,
  );
  core.material = coreMat;
  core.parent = root;
  core.isPickable = false;
  core.freezeWorldMatrix();

  const inner = buildGeodesic(Math.max(1, subdiv - 1));
  const innerScale = scale * 0.72;
  const innerMat = makeSilicaMat(scene, "silicaInner", {
    albedo: new Color3(0.55, 0.75, 0.9),
    metallic: 0.4,
    roughness: 0.2,
    emissive: new Color3(0.05, 0.12, 0.2),
  });
  for (let i = 0; i < inner.edges.length; i++) {
    const [ia, ib] = inner.edges[i];
    const a = inner.verts[ia].scale(innerScale);
    const b = inner.verts[ib].scale(innerScale);
    const tube = tubeBetween(
      scene,
      `inner_edge_${i}`,
      a,
      b,
      tubeRadius * scale * 0.28,
      Math.max(6, tubeTess - 2),
      innerMat,
    );
    tube.parent = root;
    edgeCount++;
  }

  let triangleCount = 0;
  let vertexCount = 0;
  for (const child of root.getChildMeshes(true)) {
    const idx = child.getIndices();
    const pos = child.getVerticesData(VertexBuffer.PositionKind);
    if (idx) triangleCount += idx.length / 3;
    if (pos) vertexCount += pos.length / 3;
  }

  root.metadata = { triangleCount, vertexCount, spineCount, edgeCount, quality };
  return { root, triangleCount, vertexCount, spineCount, edgeCount, quality };
}

/** Floating spore / coccus cluster for secondary interest. */
export function createSporeCluster(scene: Scene, count: number): Mesh {
  const root = new Mesh("spores", scene);
  const mat = makeSilicaMat(scene, "sporeMat", {
    albedo: new Color3(0.9, 0.55, 0.35),
    metallic: 0.1,
    roughness: 0.4,
    emissive: new Color3(0.15, 0.05, 0.02),
  });
  for (let i = 0; i < count; i++) {
    const s = MeshBuilder.CreateIcoSphere(
      `spore_${i}`,
      { radius: 0.08 + Math.random() * 0.12, subdivisions: 2 },
      scene,
    );
    const a = Math.random() * Math.PI * 2;
    const b = Math.acos(2 * Math.random() - 1);
    const r = 4.2 + Math.random() * 2.5;
    s.position.set(
      r * Math.sin(b) * Math.cos(a),
      r * Math.cos(b) * 0.6,
      r * Math.sin(b) * Math.sin(a),
    );
    s.material = mat;
    s.parent = root;
    s.freezeWorldMatrix();
  }
  return root;
}
