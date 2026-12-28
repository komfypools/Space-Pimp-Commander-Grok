# Grove — library-backed generation

## Policy
**Fewer objects, higher detail per object.** Prefer existing procedural libraries over hand-rolled primitives.

## Active libraries
| Library | License | Role |
|---------|---------|------|
| **@dgreenheck/ez-tree** | MIT | Procedural trees (Three.js mesh data) converted to Babylon `VertexData` |
| **three** | MIT | Peer dependency of ez-tree |
| **@babylonjs/core** | Apache-2.0 | Rendering, WebGPU, interaction |
| Hand fungus module | SPC | Temporary titan fungus until a fungi GLB/lib is qualified |

## Bridge
`src/grove/ezTreeToBabylon.ts` — `Tree.generate()` → branch/leaf float arrays → Babylon meshes.

## Intentionally not used (yet)
- ProcThreeTree / threejs-tree-gen — install via GitHub tarball; next candidate for GLB species quality
- TurboTwig — own renderer; use GLB export path later
- Vlox — voxel dig terrain port from shared SPC
- TopoTopo — fracture

## Scene composition
- 3 ez-tree instances (Oak Large ultra + 2 presets high)
- 1 giant violet-titan fungus
- 1 crystal cluster
- diggable terrain
