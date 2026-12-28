import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  optimizeDeps: {
    include: ["three", "@dgreenheck/ez-tree"],
  },

  base: "/Space-Pimp-Commander-Grok/",
  build: {
    target: "es2022",
    rollupOptions: {
      input: {
        game: resolve(process.cwd(), "index.html"),
        benchmark: resolve(process.cwd(), "benchmark.html"),
        voxelVolume: resolve(process.cwd(), "voxel-volume.html"),
        graphicsFrontier: resolve(process.cwd(), "graphics-frontier.html"),
        combinedFrontier: resolve(process.cwd(), "combined-frontier.html"),
        havokFrontier: resolve(process.cwd(), "havok-frontier.html"),
        groveShowcase: resolve(process.cwd(), "grove-showcase.html"),
        heroShowcase: resolve(process.cwd(), "hero-showcase.html"),
        microShowcase: resolve(process.cwd(), "micro-showcase.html"),
      },
    },
  },
});
