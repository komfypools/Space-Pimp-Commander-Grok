**Hero object (photogrammetry):** [hero-showcase.html](./hero-showcase.html) — one Poly Haven scan + HDRI, optional Gobkit dino.

> **Grok sandbox.** Prefer this repo for Grok-led work. Shared upstream: https://github.com/komfypools/Space-Pimp-Commander

# Space Pimp Commander

A persistent, strange, multiplayer frontier civilization sandbox set on Pimpala.

## World technology direction

The intended explorable world is voxel-native: terrain, buildings, interiors, vegetation, props and destruction share a detailed geometric voxel foundation. Voxel cells can use triangulated, non-cubic models; NPCs may remain rigged models. See [Voxel World Foundation](./docs/VOXEL_WORLD_FOUNDATION.md) for the engine candidate, asset/resource research, inspection system and prototype acceptance gates.

## Current build

The first browser-playable foundation is a Pimpala frontier scene built with Babylon.js and TypeScript. The Booty Bay blockout loads a modular Wild West main-street GLB (six storefront facades, boardwalks, saloon interior, jail, church, water tower and props) from its CC0 source CDN. The older procedural storefronts remain as a fallback if the asset host is unavailable. Walk with WASD, look with the mouse, hold Shift to run, and press E to interact.

The first criminal-frontier gameplay slice is wired into Booty Bay: a drivable Killdozer, a voxel-built rival distribution depot, a patrolling rigged enforcer, contraband, a fence buyer, territory capture and a cash/heat loop. The depot uses 16 cm cells, chunk-batched geometry, per-cell durability and connected structural supports. Blade damage removes actual cells; severing the load-bearing piers releases unsupported wall/roof assemblies as falling voxel geometry. Right-click or touch long-press a surviving surface to inspect its cell ID, material, durability and structural role. Bribe the enforcer on foot or run him off with the dozer. This is the first playable voxel slice; the surrounding blockout and other environment assets are still awaiting voxel conversion.

This is still an early environment integration, not the finished art direction or final asset library. Copperbluff Main Street is the preferred candidate for the long-term modular town kit; the current imported scene remains a rapid blockout. The Loose Goose loads a saloon facade with a bar, mirrored back-bar, card tables, chairs, piano, stove and spittoon. Its batwing doors animate and respond to E when approached. See [ASSET_PIPELINE.md](./ASSET_PIPELINE.md) and [ASSET_COMPARISON.md](./docs/ASSET_COMPARISON.md).

## High-detail grove showcase

- [Alien Grove Showcase](./grove-showcase.html) — breakable hero tree, fungi, crystals, diggable ground (Grok)
- Notes: [docs/GROVE_SHOWCASE_AND_LIBS.md](./docs/GROVE_SHOWCASE_AND_LIBS.md)

## Graphics + physics benchmark

- [Combined frontier](./combined-frontier.html) — voxel + HIGH scene / FX campaign
- [Havok frontier](./havok-frontier.html) — HIGH graphics + Havok rigid debris (graphics and physics together)

## Graphics benchmark

The separate [Graphics Frontier benchmark](./graphics-frontier.html) tests high-ceiling triangle throughput (up to 400M submitted triangle-equivalents), editable 3D voxel volumes, and a combined environment/effects scene. Run tiers progressively and save each JSON report. Extreme tiers may exceed mobile memory or GPU limits; stop a pass if the browser becomes unstable.



Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

For a production build:

```bash
npm run build
npm run preview
```

## Current technology foundation

- TypeScript + Vite
- Babylon.js
- glTF/GLB asset pipeline
- Babylon Physics V2 / Havok planned for physical gameplay
- Recast Navigation planned for NPC navigation
- SpacetimeDB remains the selected multiplayer/persistence candidate
- Separate MCP-compatible Archon/Demiurge agent service

The world simulation must continue without LLM connectivity.

## Design pillars

- Player identity is an Archon brain slug that can inhabit different hosts.
- Hosts remain persistent people with their own memories, relationships and histories.
- NPCs and factions can be directed by agents but continue ordinary simulation autonomously.
- Pimpala is a living frontier, not a static theme park.
- Reuse excellent existing assets before creating generic replacements.

## Controls

- WASD: move
- Mouse: look
- Shift: run
- E: interact with nearby saloon doors or inspect targeted saloon fixtures
- F: inhabit Marlow Finch when nearby, or leave his body
- Escape: release mouse
