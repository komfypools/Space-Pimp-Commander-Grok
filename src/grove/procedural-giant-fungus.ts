import { Color3, Mesh, MeshBuilder, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { foliageMaterial, makePbr } from "./materials";

export interface GiantFungus {
  root: TransformNode;
  breakable: Mesh[];
  shadowCasters: Mesh[];
}

/**
 * Hero-scale alien fungus: multi-segment stem, massive multi-layer cap,
 * radial gills, bioluminescent veins, satellite fruiting bodies.
 */
export function createGiantFungus(scene: Scene, position: Vector3, scale = 1): GiantFungus {
  const root = new TransformNode("giant-fungus", scene);
  root.position.copyFrom(position);
  root.scaling.setAll(scale);

  const breakable: Mesh[] = [];
  const shadowCasters: Mesh[] = [];

  // Materials — alien palette
  const stemMat = makePbr(scene, "gf-stem", "#d8c8a8", { roughness: 0.78, metallic: 0.02 });
  const stemRing = makePbr(scene, "gf-stem-ring", "#c4a888", { roughness: 0.7 });
  const capTop = makePbr(scene, "gf-cap-top", "#5c1f6e", {
    roughness: 0.38,
    metallic: 0.12,
    emissive: "#2a0a3a",
    emissiveIntensity: 0.2,
  });
  const capRim = makePbr(scene, "gf-cap-rim", "#8a3a9a", {
    roughness: 0.42,
    metallic: 0.1,
    emissive: "#4a1a5a",
    emissiveIntensity: 0.15,
  });
  const capSpot = makePbr(scene, "gf-cap-spot", "#e8d4f0", { roughness: 0.5 });
  const gillMat = makePbr(scene, "gf-gill", "#f0e0d0", { roughness: 0.62 });
  const veinMat = makePbr(scene, "gf-vein", "#6ef0c0", {
    roughness: 0.35,
    metallic: 0.15,
    emissive: "#2a8060",
    emissiveIntensity: 0.55,
  });
  const poreMat = makePbr(scene, "gf-pore", "#3a2840", { roughness: 0.85 });
  const volvaMat = makePbr(scene, "gf-volva", "#b8a890", { roughness: 0.88 });
  const satCap = makePbr(scene, "gf-sat-cap", "#2f6f6a", {
    roughness: 0.45,
    emissive: "#0a3030",
    emissiveIntensity: 0.18,
  });
  const satStem = makePbr(scene, "gf-sat-stem", "#c8bca0", { roughness: 0.8 });
  const slime = foliageMaterial(scene, "#4ec4a0", "gf-slime");
  slime.emissiveColor = Color3.FromHexString("#1a5040");
  slime.emissiveIntensity = 0.3;

  // --- Volva / base cup ---
  const volva = MeshBuilder.CreateCylinder(
    "gf-volva",
    { height: 2.2, diameterTop: 5.5, diameterBottom: 7.2, tessellation: 36, subdivisions: 3 },
    scene,
  );
  volva.position.y = 1.0;
  volva.parent = root;
  volva.material = volvaMat;
  volva.metadata = { grovePart: "fungus-volva", breakable: false };
  shadowCasters.push(volva);

  // Skirt flaps around volva
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const flap = MeshBuilder.CreateBox(`gf-volva-flap-${i}`, { width: 1.2, height: 1.8, depth: 0.15 }, scene);
    flap.parent = root;
    flap.position.set(Math.cos(ang) * 3.4, 1.4, Math.sin(ang) * 3.4);
    flap.rotation.y = ang;
    flap.rotation.x = 0.35;
    flap.material = volvaMat;
    flap.metadata = { grovePart: "fungus-volva", breakable: true, hp: 1 };
    breakable.push(flap);
  }

  // --- Tall multi-segment stem ---
  const stemSegs = [
    { h: 4.5, bot: 4.8, top: 4.0 },
    { h: 5.0, bot: 4.0, top: 3.4 },
    { h: 5.5, bot: 3.4, top: 2.9 },
    { h: 5.5, bot: 2.9, top: 2.5 },
    { h: 4.5, bot: 2.5, top: 2.2 },
    { h: 3.5, bot: 2.2, top: 2.0 },
  ];
  let y = 2.0;
  for (let i = 0; i < stemSegs.length; i++) {
    const s = stemSegs[i];
    const seg = MeshBuilder.CreateCylinder(
      `gf-stem-${i}`,
      {
        height: s.h,
        diameterBottom: s.bot,
        diameterTop: s.top,
        tessellation: 40,
        subdivisions: 5,
      },
      scene,
    );
    seg.position.y = y + s.h * 0.5;
    seg.parent = root;
    seg.material = i % 2 === 0 ? stemMat : stemRing;
    seg.metadata = { grovePart: "fungus-stem", breakable: i >= 4, structural: true, hp: 3 };
    if (i >= 4) breakable.push(seg);
    shadowCasters.push(seg);

    // Annular ring ridges
    const ridge = MeshBuilder.CreateTorus(
      `gf-ridge-${i}`,
      { diameter: s.top * 0.95, thickness: 0.28, tessellation: 32 },
      scene,
    );
    ridge.position.y = y + s.h * 0.92;
    ridge.parent = root;
    ridge.material = stemRing;
    ridge.metadata = { grovePart: "fungus-ring", breakable: true, hp: 1 };
    breakable.push(ridge);

    // Bioluminescent veins crawling up stem
    for (let v = 0; v < 4; v++) {
      const ang = (v / 4) * Math.PI * 2 + i * 0.4;
      const vein = MeshBuilder.CreateCylinder(
        `gf-vein-${i}-${v}`,
        { height: s.h * 0.85, diameter: 0.12, tessellation: 8 },
        scene,
      );
      vein.parent = root;
      vein.position.set(Math.cos(ang) * (s.bot * 0.48), y + s.h * 0.45, Math.sin(ang) * (s.bot * 0.48));
      vein.material = veinMat;
      vein.metadata = { grovePart: "fungus-vein", breakable: true, hp: 1 };
      breakable.push(vein);
    }
    y += s.h * 0.96;
  }
  const stemTop = y;

  // Annulus (skirt under cap)
  const annulus = MeshBuilder.CreateCylinder(
    "gf-annulus",
    { height: 0.35, diameterTop: 6.5, diameterBottom: 3.2, tessellation: 36 },
    scene,
  );
  annulus.position.y = stemTop - 0.5;
  annulus.parent = root;
  annulus.material = stemRing;
  annulus.metadata = { grovePart: "fungus-annulus", breakable: true, hp: 2 };
  breakable.push(annulus);
  shadowCasters.push(annulus);

  // --- Massive layered cap ---
  // Underside dome (pore surface)
  const underside = MeshBuilder.CreateSphere(
    "gf-underside",
    { diameter: 22, segments: 48 },
    scene,
  );
  underside.position.y = stemTop + 2.2;
  underside.scaling.y = 0.28;
  underside.parent = root;
  underside.material = poreMat;
  underside.metadata = { grovePart: "fungus-pore", breakable: false };
  shadowCasters.push(underside);

  // Radial gills (many thin planes)
  for (let g = 0; g < 48; g++) {
    const ang = (g / 48) * Math.PI * 2;
    const gill = MeshBuilder.CreateBox(
      `gf-gill-${g}`,
      { width: 9.5, height: 1.1, depth: 0.06 },
      scene,
    );
    gill.parent = root;
    gill.position.set(Math.cos(ang) * 4.5, stemTop + 1.6, Math.sin(ang) * 4.5);
    gill.rotation.y = ang;
    gill.rotation.x = 0.15;
    gill.material = gillMat;
    gill.metadata = { grovePart: "fungus-gill", breakable: true, hp: 1 };
    if (g % 3 === 0) breakable.push(gill);
  }

  // Main cap dome (top)
  const cap = MeshBuilder.CreateSphere(
    "gf-cap",
    { diameter: 24, segments: 56 },
    scene,
  );
  cap.position.y = stemTop + 4.5;
  cap.scaling.y = 0.38;
  cap.parent = root;
  cap.material = capTop;
  cap.metadata = { grovePart: "fungus-cap", breakable: true, hp: 4, structural: true };
  breakable.push(cap);
  shadowCasters.push(cap);

  // Cap rim flare
  const rim = MeshBuilder.CreateTorus(
    "gf-cap-rim",
    { diameter: 22, thickness: 1.4, tessellation: 48 },
    scene,
  );
  rim.position.y = stemTop + 2.8;
  rim.parent = root;
  rim.material = capRim;
  rim.metadata = { grovePart: "fungus-cap-rim", breakable: true, hp: 2 };
  breakable.push(rim);

  // Spots on cap
  for (let s = 0; s < 28; s++) {
    const ang = (s / 28) * Math.PI * 2 + (s % 5) * 0.1;
    const dist = 2 + (s % 7) * 1.1;
    const spot = MeshBuilder.CreateSphere(`gf-spot-${s}`, { diameter: 1.2 + (s % 4) * 0.35, segments: 12 }, scene);
    spot.parent = root;
    spot.position.set(Math.cos(ang) * dist, stemTop + 5.2 - dist * 0.08, Math.sin(ang) * dist);
    spot.scaling.y = 0.35;
    spot.material = s % 4 === 0 ? veinMat : capSpot;
    spot.metadata = { grovePart: "fungus-spot", breakable: true, hp: 1 };
    breakable.push(spot);
  }

  // Cap surface ridges (radial)
  for (let r = 0; r < 16; r++) {
    const ang = (r / 16) * Math.PI * 2;
    const ridge = MeshBuilder.CreateBox(`gf-cap-ridge-${r}`, { width: 10, height: 0.35, depth: 0.4 }, scene);
    ridge.parent = root;
    ridge.position.set(Math.cos(ang) * 5, stemTop + 5.0, Math.sin(ang) * 5);
    ridge.rotation.y = ang;
    ridge.rotation.x = -0.2;
    ridge.material = capRim;
    ridge.metadata = { grovePart: "fungus-cap-ridge", breakable: true, hp: 1 };
    breakable.push(ridge);
  }

  // --- Satellite fruiting bodies around base ---
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const dist = 8 + (i % 3) * 2.5;
    const sh = 1.4 + (i % 4) * 0.6;
    const stem = MeshBuilder.CreateCylinder(
      `gf-sat-stem-${i}`,
      { height: sh, diameterTop: 0.35, diameterBottom: 0.55, tessellation: 16, subdivisions: 2 },
      scene,
    );
    stem.parent = root;
    stem.position.set(Math.cos(ang) * dist, sh * 0.5, Math.sin(ang) * dist);
    stem.material = satStem;
    stem.metadata = { grovePart: "fungus-stem", breakable: true, hp: 1 };

    const scap = MeshBuilder.CreateSphere(`gf-sat-cap-${i}`, { diameter: 1.8 + (i % 3) * 0.4, segments: 20 }, scene);
    scap.parent = root;
    scap.position.set(Math.cos(ang) * dist, sh + 0.5, Math.sin(ang) * dist);
    scap.scaling.y = 0.4;
    scap.material = i % 2 ? satCap : capTop;
    scap.metadata = { grovePart: "fungus-cap", breakable: true, hp: 1 };

    breakable.push(stem, scap);
    shadowCasters.push(stem, scap);
  }

  // Ground slime colony near base
  for (let i = 0; i < 24; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 3 + Math.random() * 9;
    const dot = MeshBuilder.CreateSphere(`gf-slime-${i}`, { diameter: 0.25 + Math.random() * 0.4, segments: 10 }, scene);
    dot.parent = root;
    dot.position.set(Math.cos(ang) * dist, 0.08, Math.sin(ang) * dist);
    dot.scaling.y = 0.28;
    dot.material = slime;
    dot.metadata = { grovePart: "colony", breakable: true, hp: 1 };
    breakable.push(dot);
  }

  // Secondary mid-size mushrooms for composition
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.4;
    const dist = 14 + i * 1.5;
    const mh = 3.5 + i * 0.8;
    const ms = MeshBuilder.CreateCylinder(
      `gf-mid-stem-${i}`,
      { height: mh, diameterTop: 0.8, diameterBottom: 1.3, tessellation: 24, subdivisions: 3 },
      scene,
    );
    ms.parent = root;
    ms.position.set(Math.cos(ang) * dist, mh * 0.5, Math.sin(ang) * dist);
    ms.material = stemMat;
    ms.metadata = { grovePart: "fungus-stem", breakable: true, hp: 2 };

    const mc = MeshBuilder.CreateSphere(`gf-mid-cap-${i}`, { diameter: 5 + i * 0.5, segments: 32 }, scene);
    mc.parent = root;
    mc.position.set(Math.cos(ang) * dist, mh + 1.2, Math.sin(ang) * dist);
    mc.scaling.y = 0.36;
    mc.material = i % 2 ? capTop : satCap;
    mc.metadata = { grovePart: "fungus-cap", breakable: true, hp: 2 };

    breakable.push(ms, mc);
    shadowCasters.push(ms, mc);
  }

  return { root, breakable, shadowCasters };
}
