# Alien Grove Showcase (Grok) — notes

## Goal
High-detail, interactive, destructible grove on `Space-Pimp-Commander-Grok` only.
Hybrid mesh showcase first; Vlox terrain port is a follow-up (upstream already has Vlox island).

## Runnable
- Local: `npm install && npm run dev` → `/grove-showcase.html`
- Pages: `/Space-Pimp-Commander-Grok/grove-showcase.html`

## Interactions
- Break fungus caps / stems, branches, foliage, crystals
- Click terrain to excavate (vertex dig)

## Library research (use / evaluate)

| Library | License | Fit | Notes |
|---------|---------|-----|-------|
| **Babylon NodeGeometry** | Babylon license | Runtime procedural meshes | Prefer before custom generators where possible |
| **@babylonjs/procedural-textures** | Apache-2.0 | Materials | Bark / moss / noise without huge textures |
| **ProcThreeTree / TreeGen Studio** | MIT | Trees | Three.js → export GLB → Babylon; not runtime Three in SPC |
| **TurboTwig** | check repo | Branching plants | GLB export path |
| **TopoTopo** | Apache-2.0 | SDF, fracture, remesh | Strong for breakable minerals / booleans |
| **proc-shrooms** | check | Fungi | Blender offline → GLB |
| **GrowthNodes** | GPL-3.0 | Organic growth | License may contaminate; prefer asset export only |
| **@divinevoxel/vlox** + **vlox-babylon** | project pins | Voxel terrain | Port from shared SPC; do not reinvent mesher |
| **@dvegames/vlox** | check | Game components on Vlox | Evaluate after Vlox port |
| **Havok (Babylon Physics V2)** | Babylon/Havok terms | Debris | Proven on S23 in havok-frontier bench |

## Decision
This showcase uses **hand-authored procedural Babylon meshes** for visible quality and part metadata immediately.
Next upgrades: Vlox dig terrain, GLB from ProcThreeTree/TurboTwig, TopoTopo fracture for crystals, limited Havok on broken parts.

## Current generator (important)

**No external procedural library is wired yet.**

The grove is **hand-authored Babylon.js geometry**:
- `MeshBuilder` cylinders / tubes / icospheres
- Canvas `DynamicTexture` noise for bark/soil/leaves
- Part metadata for breakables

Benchmarks (combined-frontier / Havok) proved S23 can hold **HIGH** load and large triangle counts. This showcase is being scaled up toward that budget.

**Next library integrations to qualify (not done):**
1. ProcThreeTree / TurboTwig → GLB hero trees
2. Babylon NodeGeometry for structured procedural meshes
3. Vlox for true diggable voxel terrain (port from shared SPC)
4. TopoTopo for crystal fracture
