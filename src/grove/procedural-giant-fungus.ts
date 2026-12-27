import { Color3, Mesh, MeshBuilder, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { foliageMaterial, makePbr } from "./materials";

export interface GiantFungus {
  root: TransformNode;
  breakable: Mesh[];
  shadowCasters: Mesh[];
}

export type FungusSpeciesId =
  | "violet-titan"
  | "ember-cap"
  | "jade-parasol"
  | "ghost-bell"
  | "ink-trumpet"
  | "solar-shelf";

export interface FungusSpecies {
  id: FungusSpeciesId;
  stem: string;
  stemAlt: string;
  cap: string;
  capRim: string;
  spot: string;
  gill: string;
  vein: string;
  pore: string;
  volva: string;
  satCap: string;
  emissiveCap: string;
  emissiveVein: string;
  /** Overall height multiplier for stem stack */
  tallness: number;
  /** Cap diameter multiplier */
  capSpan: number;
  /** How pointed / flat the cap is (y scale) */
  capFlatness: number;
  stemTess: number;
  capSegs: number;
  gillCount: number;
  spotCount: number;
}

export const FUNGUS_SPECIES: FungusSpecies[] = [
  {
    id: "violet-titan",
    stem: "#d8c8a8",
    stemAlt: "#c4a888",
    cap: "#5c1f6e",
    capRim: "#8a3a9a",
    spot: "#e8d4f0",
    gill: "#f0e0d0",
    vein: "#6ef0c0",
    pore: "#3a2840",
    volva: "#b8a890",
    satCap: "#2f6f6a",
    emissiveCap: "#2a0a3a",
    emissiveVein: "#2a8060",
    tallness: 1.0,
    capSpan: 1.0,
    capFlatness: 0.38,
    stemTess: 40,
    capSegs: 56,
    gillCount: 48,
    spotCount: 28,
  },
  {
    id: "ember-cap",
    stem: "#e8d0b0",
    stemAlt: "#d0a878",
    cap: "#c43b18",
    capRim: "#e07030",
    spot: "#ffe0a0",
    gill: "#f5c090",
    vein: "#ff9040",
    pore: "#4a2010",
    volva: "#a88868",
    satCap: "#a03018",
    emissiveCap: "#5a1508",
    emissiveVein: "#803010",
    tallness: 0.85,
    capSpan: 1.25,
    capFlatness: 0.32,
    stemTess: 36,
    capSegs: 48,
    gillCount: 40,
    spotCount: 32,
  },
  {
    id: "jade-parasol",
    stem: "#c8ddd0",
    stemAlt: "#a8c8b8",
    cap: "#1a6a58",
    capRim: "#2a9078",
    spot: "#b8f0d8",
    gill: "#e0f5ec",
    vein: "#40e0c0",
    pore: "#1a3028",
    volva: "#90a898",
    satCap: "#0d5040",
    emissiveCap: "#0a3028",
    emissiveVein: "#186050",
    tallness: 1.15,
    capSpan: 0.9,
    capFlatness: 0.28,
    stemTess: 40,
    capSegs: 52,
    gillCount: 44,
    spotCount: 20,
  },
  {
    id: "ghost-bell",
    stem: "#e8e8f0",
    stemAlt: "#d0d0e0",
    cap: "#c8d0e8",
    capRim: "#a0b0d0",
    spot: "#ffffff",
    gill: "#f0f0ff",
    vein: "#a0c0ff",
    pore: "#404050",
    volva: "#c0c0d0",
    satCap: "#9098b0",
    emissiveCap: "#405070",
    emissiveVein: "#3050a0",
    tallness: 1.35,
    capSpan: 0.7,
    capFlatness: 0.55,
    stemTess: 32,
    capSegs: 40,
    gillCount: 32,
    spotCount: 12,
  },
  {
    id: "ink-trumpet",
    stem: "#2a2a30",
    stemAlt: "#3a3a48",
    cap: "#1a1a22",
    capRim: "#3a2a50",
    spot: "#6a4a8a",
    gill: "#4a4050",
    vein: "#9050e0",
    pore: "#0a0a10",
    volva: "#2a2830",
    satCap: "#2a1a40",
    emissiveCap: "#1a0a30",
    emissiveVein: "#4a2080",
    tallness: 0.75,
    capSpan: 1.1,
    capFlatness: 0.48,
    stemTess: 36,
    capSegs: 44,
    gillCount: 36,
    spotCount: 16,
  },
  {
    id: "solar-shelf",
    stem: "#e8c878",
    stemAlt: "#d0a850",
    cap: "#f0c030",
    capRim: "#f0e080",
    spot: "#fff8d0",
    gill: "#ffe8a0",
    vein: "#ffe060",
    pore: "#605020",
    volva: "#c0a060",
    satCap: "#d0a020",
    emissiveCap: "#806010",
    emissiveVein: "#a08020",
    tallness: 0.55,
    capSpan: 1.45,
    capFlatness: 0.22,
    stemTess: 40,
    capSegs: 56,
    gillCount: 52,
    spotCount: 36,
  },
];

function matsFor(scene: Scene, sp: FungusSpecies, tag: string) {
  return {
    stem: makePbr(scene, `${tag}-stem`, sp.stem, { roughness: 0.78, metallic: 0.02 }),
    stemAlt: makePbr(scene, `${tag}-stem-alt`, sp.stemAlt, { roughness: 0.7 }),
    cap: makePbr(scene, `${tag}-cap`, sp.cap, {
      roughness: 0.38,
      metallic: 0.12,
      emissive: sp.emissiveCap,
      emissiveIntensity: 0.22,
    }),
    capRim: makePbr(scene, `${tag}-rim`, sp.capRim, {
      roughness: 0.42,
      metallic: 0.1,
      emissive: sp.emissiveCap,
      emissiveIntensity: 0.15,
    }),
    spot: makePbr(scene, `${tag}-spot`, sp.spot, { roughness: 0.5 }),
    gill: makePbr(scene, `${tag}-gill`, sp.gill, { roughness: 0.62 }),
    vein: makePbr(scene, `${tag}-vein`, sp.vein, {
      roughness: 0.35,
      metallic: 0.15,
      emissive: sp.emissiveVein,
      emissiveIntensity: 0.55,
    }),
    pore: makePbr(scene, `${tag}-pore`, sp.pore, { roughness: 0.85 }),
    volva: makePbr(scene, `${tag}-volva`, sp.volva, { roughness: 0.88 }),
    satCap: makePbr(scene, `${tag}-sat`, sp.satCap, {
      roughness: 0.45,
      emissive: sp.emissiveCap,
      emissiveIntensity: 0.18,
    }),
  };
}

/**
 * Hero-scale alien fungus with species variants.
 * scale ~1 is already large; forest titans often use 0.45–1.6.
 */
export function createGiantFungus(
  scene: Scene,
  position: Vector3,
  scale = 1,
  species: FungusSpecies | FungusSpeciesId = "violet-titan",
  options?: { satellites?: boolean; midSize?: boolean; detail?: "full" | "medium" | "low" },
): GiantFungus {
  const sp = typeof species === "string" ? FUNGUS_SPECIES.find((s) => s.id === species)! : species;
  const detail = options?.detail ?? "full";
  const doSat = options?.satellites !== false && detail !== "low";
  const doMid = options?.midSize !== false && detail === "full";

  const root = new TransformNode(`fungus-${sp.id}`, scene);
  root.position.copyFrom(position);
  root.scaling.setAll(scale);

  const tag = `${sp.id}-${position.x.toFixed(0)}-${position.z.toFixed(0)}`;
  const M = matsFor(scene, sp, tag);
  const breakable: Mesh[] = [];
  const shadowCasters: Mesh[] = [];

  const slime = foliageMaterial(scene, "#4ec4a0", `${tag}-slime`);
  slime.emissiveColor = Color3.FromHexString("#1a5040");
  slime.emissiveIntensity = 0.3;

  const tall = sp.tallness;
  const span = sp.capSpan;

  // Volva
  const volva = MeshBuilder.CreateCylinder(
    `${tag}-volva`,
    { height: 2.2, diameterTop: 5.5 * span, diameterBottom: 7.2 * span, tessellation: detail === "low" ? 20 : 36, subdivisions: 3 },
    scene,
  );
  volva.position.y = 1.0;
  volva.parent = root;
  volva.material = M.volva;
  volva.metadata = { grovePart: "fungus-volva", breakable: false, species: sp.id };
  shadowCasters.push(volva);

  if (detail !== "low") {
    const flaps = detail === "full" ? 12 : 8;
    for (let i = 0; i < flaps; i++) {
      const ang = (i / flaps) * Math.PI * 2;
      const flap = MeshBuilder.CreateBox(`${tag}-flap-${i}`, { width: 1.2 * span, height: 1.8, depth: 0.15 }, scene);
      flap.parent = root;
      flap.position.set(Math.cos(ang) * 3.4 * span, 1.4, Math.sin(ang) * 3.4 * span);
      flap.rotation.y = ang;
      flap.rotation.x = 0.35;
      flap.material = M.volva;
      flap.metadata = { grovePart: "fungus-volva", breakable: true, hp: 1, species: sp.id };
      breakable.push(flap);
    }
  }

  // Stem stack
  const stemSegs = [
    { h: 4.5 * tall, bot: 4.8, top: 4.0 },
    { h: 5.0 * tall, bot: 4.0, top: 3.4 },
    { h: 5.5 * tall, bot: 3.4, top: 2.9 },
    { h: 5.5 * tall, bot: 2.9, top: 2.5 },
    { h: 4.5 * tall, bot: 2.5, top: 2.2 },
    { h: 3.5 * tall, bot: 2.2, top: 2.0 },
  ];
  // Ghost-bell: thinner stem; solar-shelf: shorter already via tallness
  const stemScale = sp.id === "ghost-bell" ? 0.7 : sp.id === "ink-trumpet" ? 1.15 : 1;
  let y = 2.0;
  const tess = detail === "low" ? 20 : detail === "medium" ? 28 : sp.stemTess;
  for (let i = 0; i < stemSegs.length; i++) {
    const s = stemSegs[i];
    const seg = MeshBuilder.CreateCylinder(
      `${tag}-stem-${i}`,
      {
        height: s.h,
        diameterBottom: s.bot * stemScale,
        diameterTop: s.top * stemScale,
        tessellation: tess,
        subdivisions: detail === "low" ? 2 : 5,
      },
      scene,
    );
    seg.position.y = y + s.h * 0.5;
    seg.parent = root;
    seg.material = i % 2 === 0 ? M.stem : M.stemAlt;
    seg.metadata = { grovePart: "fungus-stem", breakable: i >= 4, structural: true, hp: 3, species: sp.id };
    if (i >= 4) breakable.push(seg);
    shadowCasters.push(seg);

    if (detail !== "low") {
      const ridge = MeshBuilder.CreateTorus(
        `${tag}-ridge-${i}`,
        { diameter: s.top * stemScale * 0.95, thickness: 0.28, tessellation: 28 },
        scene,
      );
      ridge.position.y = y + s.h * 0.92;
      ridge.parent = root;
      ridge.material = M.stemAlt;
      ridge.metadata = { grovePart: "fungus-ring", breakable: true, hp: 1, species: sp.id };
      breakable.push(ridge);
    }

    if (detail === "full") {
      for (let v = 0; v < 4; v++) {
        const ang = (v / 4) * Math.PI * 2 + i * 0.4;
        const vein = MeshBuilder.CreateCylinder(
          `${tag}-vein-${i}-${v}`,
          { height: s.h * 0.85, diameter: 0.12, tessellation: 8 },
          scene,
        );
        vein.parent = root;
        vein.position.set(Math.cos(ang) * (s.bot * stemScale * 0.48), y + s.h * 0.45, Math.sin(ang) * (s.bot * stemScale * 0.48));
        vein.material = M.vein;
        vein.metadata = { grovePart: "fungus-vein", breakable: true, hp: 1, species: sp.id };
        breakable.push(vein);
      }
    }
    y += s.h * 0.96;
  }
  const stemTop = y;

  // Annulus
  const annulus = MeshBuilder.CreateCylinder(
    `${tag}-annulus`,
    { height: 0.35, diameterTop: 6.5 * span, diameterBottom: 3.2 * stemScale, tessellation: tess },
    scene,
  );
  annulus.position.y = stemTop - 0.5;
  annulus.parent = root;
  annulus.material = M.stemAlt;
  annulus.metadata = { grovePart: "fungus-annulus", breakable: true, hp: 2, species: sp.id };
  breakable.push(annulus);
  shadowCasters.push(annulus);

  // Cap stack
  const capD = 24 * span;
  const capSegs = detail === "low" ? 24 : detail === "medium" ? 36 : sp.capSegs;

  const underside = MeshBuilder.CreateSphere(`${tag}-underside`, { diameter: capD * 0.92, segments: capSegs }, scene);
  underside.position.y = stemTop + 2.2 * span;
  underside.scaling.y = sp.capFlatness * 0.75;
  underside.parent = root;
  underside.material = M.pore;
  underside.metadata = { grovePart: "fungus-pore", breakable: false, species: sp.id };
  shadowCasters.push(underside);

  const gillN = detail === "low" ? 16 : detail === "medium" ? 28 : sp.gillCount;
  for (let g = 0; g < gillN; g++) {
    const ang = (g / gillN) * Math.PI * 2;
    const gill = MeshBuilder.CreateBox(
      `${tag}-gill-${g}`,
      { width: 9.5 * span, height: 1.1 * span, depth: 0.06 },
      scene,
    );
    gill.parent = root;
    gill.position.set(Math.cos(ang) * 4.5 * span, stemTop + 1.6 * span, Math.sin(ang) * 4.5 * span);
    gill.rotation.y = ang;
    gill.rotation.x = 0.15;
    gill.material = M.gill;
    gill.metadata = { grovePart: "fungus-gill", breakable: true, hp: 1, species: sp.id };
    if (g % 2 === 0) breakable.push(gill);
  }

  const cap = MeshBuilder.CreateSphere(`${tag}-cap`, { diameter: capD, segments: capSegs }, scene);
  cap.position.y = stemTop + 4.5 * span * (sp.capFlatness / 0.38);
  cap.scaling.y = sp.capFlatness;
  cap.parent = root;
  cap.material = M.cap;
  cap.metadata = { grovePart: "fungus-cap", breakable: true, hp: 4, structural: true, species: sp.id };
  breakable.push(cap);
  shadowCasters.push(cap);

  const rim = MeshBuilder.CreateTorus(
    `${tag}-rim`,
    { diameter: capD * 0.92, thickness: 1.4 * span, tessellation: detail === "low" ? 24 : 48 },
    scene,
  );
  rim.position.y = stemTop + 2.8 * span;
  rim.parent = root;
  rim.material = M.capRim;
  rim.metadata = { grovePart: "fungus-cap-rim", breakable: true, hp: 2, species: sp.id };
  breakable.push(rim);

  if (detail !== "low") {
    const spots = detail === "full" ? sp.spotCount : Math.floor(sp.spotCount * 0.6);
    for (let s = 0; s < spots; s++) {
      const ang = (s / spots) * Math.PI * 2 + (s % 5) * 0.1;
      const dist = (2 + (s % 7) * 1.1) * span;
      const spot = MeshBuilder.CreateSphere(`${tag}-spot-${s}`, { diameter: (1.2 + (s % 4) * 0.35) * span, segments: 12 }, scene);
      spot.parent = root;
      spot.position.set(Math.cos(ang) * dist, stemTop + 5.2 * span - dist * 0.08, Math.sin(ang) * dist);
      spot.scaling.y = 0.35;
      spot.material = s % 4 === 0 ? M.vein : M.spot;
      spot.metadata = { grovePart: "fungus-spot", breakable: true, hp: 1, species: sp.id };
      breakable.push(spot);
    }

    if (detail === "full") {
      for (let r = 0; r < 16; r++) {
        const ang = (r / 16) * Math.PI * 2;
        const ridge = MeshBuilder.CreateBox(`${tag}-cap-ridge-${r}`, { width: 10 * span, height: 0.35, depth: 0.4 }, scene);
        ridge.parent = root;
        ridge.position.set(Math.cos(ang) * 5 * span, stemTop + 5.0 * span, Math.sin(ang) * 5 * span);
        ridge.rotation.y = ang;
        ridge.rotation.x = -0.2;
        ridge.material = M.capRim;
        ridge.metadata = { grovePart: "fungus-cap-ridge", breakable: true, hp: 1, species: sp.id };
        breakable.push(ridge);
      }
    }
  }

  // Satellites
  if (doSat) {
    const satN = detail === "full" ? 10 : 6;
    for (let i = 0; i < satN; i++) {
      const ang = (i / satN) * Math.PI * 2;
      const dist = (8 + (i % 3) * 2.5) * span;
      const sh = 1.4 + (i % 4) * 0.6;
      const stem = MeshBuilder.CreateCylinder(
        `${tag}-sat-stem-${i}`,
        { height: sh, diameterTop: 0.35, diameterBottom: 0.55, tessellation: 14, subdivisions: 2 },
        scene,
      );
      stem.parent = root;
      stem.position.set(Math.cos(ang) * dist, sh * 0.5, Math.sin(ang) * dist);
      stem.material = M.stem;
      stem.metadata = { grovePart: "fungus-stem", breakable: true, hp: 1, species: sp.id };

      const scap = MeshBuilder.CreateSphere(`${tag}-sat-cap-${i}`, { diameter: 1.8 + (i % 3) * 0.4, segments: 16 }, scene);
      scap.parent = root;
      scap.position.set(Math.cos(ang) * dist, sh + 0.5, Math.sin(ang) * dist);
      scap.scaling.y = 0.4;
      scap.material = i % 2 ? M.satCap : M.cap;
      scap.metadata = { grovePart: "fungus-cap", breakable: true, hp: 1, species: sp.id };

      breakable.push(stem, scap);
      if (i % 2 === 0) shadowCasters.push(stem, scap);
    }
  }

  if (detail === "full") {
    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 3 + Math.random() * 9;
      const dot = MeshBuilder.CreateSphere(`${tag}-slime-${i}`, { diameter: 0.25 + Math.random() * 0.4, segments: 8 }, scene);
      dot.parent = root;
      dot.position.set(Math.cos(ang) * dist * span, 0.08, Math.sin(ang) * dist * span);
      dot.scaling.y = 0.28;
      dot.material = slime;
      dot.metadata = { grovePart: "colony", breakable: true, hp: 1, species: sp.id };
      breakable.push(dot);
    }
  }

  if (doMid) {
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + 0.4;
      const dist = 14 + i * 1.5;
      const mh = 3.5 + i * 0.8;
      const ms = MeshBuilder.CreateCylinder(
        `${tag}-mid-stem-${i}`,
        { height: mh, diameterTop: 0.8, diameterBottom: 1.3, tessellation: 20, subdivisions: 3 },
        scene,
      );
      ms.parent = root;
      ms.position.set(Math.cos(ang) * dist, mh * 0.5, Math.sin(ang) * dist);
      ms.material = M.stem;
      ms.metadata = { grovePart: "fungus-stem", breakable: true, hp: 2, species: sp.id };

      const mc = MeshBuilder.CreateSphere(`${tag}-mid-cap-${i}`, { diameter: 5 + i * 0.5, segments: 28 }, scene);
      mc.parent = root;
      mc.position.set(Math.cos(ang) * dist, mh + 1.2, Math.sin(ang) * dist);
      mc.scaling.y = 0.36;
      mc.material = i % 2 ? M.cap : M.satCap;
      mc.metadata = { grovePart: "fungus-cap", breakable: true, hp: 2, species: sp.id };

      breakable.push(ms, mc);
      shadowCasters.push(ms, mc);
    }
  }

  return { root, breakable, shadowCasters };
}

/** Scatter a fungal forest of mixed titan species around a center. */
export function createFungalForest(
  scene: Scene,
  center: Vector3,
  opts?: { titans?: number; includeCenterpiece?: boolean },
): { breakable: Mesh[]; shadowCasters: Mesh[]; count: number } {
  const breakable: Mesh[] = [];
  const shadowCasters: Mesh[] = [];
  const titans = opts?.titans ?? 9;
  const includeCenter = opts?.includeCenterpiece !== false;

  if (includeCenter) {
    // Even bigger centerpiece — violet titan at 1.55 scale
    const centerpiece = createGiantFungus(scene, center, 1.55, "violet-titan", {
      detail: "full",
      satellites: true,
      midSize: true,
    });
    breakable.push(...centerpiece.breakable);
    shadowCasters.push(...centerpiece.shadowCasters);
  }

  // Ring of large titans — mixed species
  const ring = [
    { ang: 0.0, dist: 38, scale: 1.05, sp: "ember-cap" as FungusSpeciesId, detail: "full" as const },
    { ang: 0.7, dist: 44, scale: 0.95, sp: "jade-parasol", detail: "full" },
    { ang: 1.4, dist: 36, scale: 1.2, sp: "ghost-bell", detail: "full" },
    { ang: 2.1, dist: 48, scale: 0.88, sp: "ink-trumpet", detail: "medium" },
    { ang: 2.8, dist: 40, scale: 1.1, sp: "solar-shelf", detail: "full" },
    { ang: 3.5, dist: 52, scale: 0.8, sp: "violet-titan", detail: "medium" },
    { ang: 4.2, dist: 42, scale: 1.0, sp: "ember-cap", detail: "medium" },
    { ang: 4.9, dist: 46, scale: 1.15, sp: "jade-parasol", detail: "full" },
    { ang: 5.6, dist: 34, scale: 0.92, sp: "ghost-bell", detail: "medium" },
  ].slice(0, Math.max(0, titans - (includeCenter ? 1 : 0)));

  for (const t of ring) {
    const pos = new Vector3(
      center.x + Math.cos(t.ang) * t.dist,
      0,
      center.z + Math.sin(t.ang) * t.dist,
    );
    const f = createGiantFungus(scene, pos, t.scale, t.sp as FungusSpeciesId, {
      detail: t.detail as "full" | "medium" | "low",
      satellites: t.detail === "full",
      midSize: false,
    });
    breakable.push(...f.breakable);
    shadowCasters.push(...f.shadowCasters);
  }

  // Second scatter ring — smaller understory giants
  const under = [
    { ang: 0.3, dist: 22, scale: 0.55, sp: "ink-trumpet" as FungusSpeciesId },
    { ang: 1.1, dist: 26, scale: 0.5, sp: "solar-shelf" },
    { ang: 2.0, dist: 24, scale: 0.6, sp: "ember-cap" },
    { ang: 2.9, dist: 28, scale: 0.48, sp: "jade-parasol" },
    { ang: 3.8, dist: 23, scale: 0.58, sp: "ghost-bell" },
    { ang: 4.7, dist: 27, scale: 0.52, sp: "violet-titan" },
    { ang: 5.5, dist: 25, scale: 0.45, sp: "ink-trumpet" },
  ];
  for (const t of under) {
    const pos = new Vector3(center.x + Math.cos(t.ang) * t.dist, 0, center.z + Math.sin(t.ang) * t.dist);
    const f = createGiantFungus(scene, pos, t.scale, t.sp as FungusSpeciesId, {
      detail: "low",
      satellites: false,
      midSize: false,
    });
    breakable.push(...f.breakable);
    shadowCasters.push(...f.shadowCasters);
  }

  return { breakable, shadowCasters, count: 1 + ring.length + under.length };
}
