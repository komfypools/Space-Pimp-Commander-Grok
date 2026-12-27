import { Color3, DynamicTexture, PBRMaterial, Scene, Texture } from "@babylonjs/core";

function noiseTexture(
  scene: Scene,
  name: string,
  size: number,
  paint: (ctx: CanvasRenderingContext2D, size: number) => void,
): DynamicTexture {
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  paint(ctx, size);
  tex.update(false);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Dense procedural bark albedo + rough variation. */
export function barkMaterial(scene: Scene, name = "bark-hd"): PBRMaterial {
  const albedo = noiseTexture(scene, name + "-alb", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const grain = hash(x * 0.07, y * 0.9) * 0.45 + hash(x * 0.2, y * 0.15) * 0.35;
        const crack = Math.abs(Math.sin(x * 0.35 + hash(y, x) * 6.0)) < 0.08 ? 0.25 : 0;
        const v = 0.18 + grain * 0.35 - crack;
        const i = (y * s + x) * 4;
        img.data[i] = (v * 90 + 25) | 0;
        img.data[i + 1] = (v * 55 + 12) | 0;
        img.data[i + 2] = (v * 28 + 6) | 0;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  const m = new PBRMaterial(name, scene);
  m.albedoTexture = albedo;
  m.albedoColor = new Color3(0.55, 0.4, 0.28);
  m.metallic = 0.02;
  m.roughness = 0.88;
  m.bumpTexture = albedo;
  m.invertNormalMapY = true;
  if (m.bumpTexture) m.bumpTexture.level = 0.55;
  return m;
}

export function foliageMaterial(scene: Scene, hex: string, name: string): PBRMaterial {
  const base = Color3.FromHexString(hex);
  const albedo = noiseTexture(scene, name + "-alb", 256, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = hash(x * 0.15, y * 0.15) * 0.5 + hash(x * 0.4, y * 0.4) * 0.5;
        const i = (y * s + x) * 4;
        img.data[i] = Math.min(255, (base.r * 255 * (0.65 + n * 0.5)) | 0);
        img.data[i + 1] = Math.min(255, (base.g * 255 * (0.65 + n * 0.5)) | 0);
        img.data[i + 2] = Math.min(255, (base.b * 255 * (0.55 + n * 0.45)) | 0);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  const m = new PBRMaterial(name, scene);
  m.albedoTexture = albedo;
  m.albedoColor = base;
  m.metallic = 0.0;
  m.roughness = 0.72;
  m.twoSidedLighting = true;
  return m;
}

export function soilMaterial(scene: Scene): PBRMaterial {
  const albedo = noiseTexture(scene, "soil-alb", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = hash(x * 0.08, y * 0.08) * 0.6 + hash(x * 0.3, y * 0.3) * 0.4;
        const moss = hash(x * 0.05 + 3, y * 0.05) > 0.72 ? 1 : 0;
        const i = (y * s + x) * 4;
        img.data[i] = (40 + n * 50 - moss * 10) | 0;
        img.data[i + 1] = (48 + n * 40 + moss * 35) | 0;
        img.data[i + 2] = (28 + n * 25 - moss * 5) | 0;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  const m = new PBRMaterial("soil-hd", scene);
  m.albedoTexture = albedo;
  m.albedoColor = new Color3(0.45, 0.5, 0.32);
  m.roughness = 0.94;
  m.metallic = 0.01;
  return m;
}

export function makePbr(
  scene: Scene,
  name: string,
  albedo: string,
  opts?: { metallic?: number; roughness?: number; emissive?: string; emissiveIntensity?: number },
) {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = Color3.FromHexString(albedo);
  m.metallic = opts?.metallic ?? 0.04;
  m.roughness = opts?.roughness ?? 0.72;
  if (opts?.emissive) {
    m.emissiveColor = Color3.FromHexString(opts.emissive);
    m.emissiveIntensity = opts.emissiveIntensity ?? 0.35;
  }
  return m;
}

export function crystalMaterial(scene: Scene, hex: string, name: string, emissive: string): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = Color3.FromHexString(hex);
  m.metallic = 0.05;
  m.roughness = 0.12;
  m.emissiveColor = Color3.FromHexString(emissive);
  m.emissiveIntensity = 0.45;
  m.environmentIntensity = 1.2;
  return m;
}
