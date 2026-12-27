import { Color3, PBRMaterial, Scene } from "@babylonjs/core";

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
