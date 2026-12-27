import {
  Mesh,
  PointerEventTypes,
  Scene,
  Vector3,
} from "@babylonjs/core";

export interface InteractionApi {
  lastAction: string;
  brokenCount: number;
}

/**
 * Click / tap breakable grove parts. Caps detach from stems; crystals tip outward; branches fall.
 */
export function installGroveInteraction(
  scene: Scene,
  canvas: HTMLCanvasElement,
  onAction: (msg: string) => void,
  digTerrain?: (x: number, z: number, radius?: number) => number,
): InteractionApi {
  const api: InteractionApi = { lastAction: "none", brokenCount: 0 };

  scene.onPointerObservable.add((pointerInfo) => {
    if (pointerInfo.type !== PointerEventTypes.POINTERPICK) return;
    const pick = pointerInfo.pickInfo;
    if (!pick?.hit || !pick.pickedMesh) return;
    const mesh = pick.pickedMesh as Mesh;
    const meta = mesh.metadata || {};

    if (meta.diggable && digTerrain && pick.pickedPoint) {
      const n = digTerrain(pick.pickedPoint.x, pick.pickedPoint.z, 2.8);
      api.lastAction = `excavated terrain (${n} verts)`;
      api.brokenCount++;
      onAction(api.lastAction);
      return;
    }

    if (!meta.breakable) {
      if (meta.grovePart) {
        onAction(`selected ${meta.grovePart} (not breakable)`);
      }
      return;
    }

    // Detach: unparent and animate simple fall
    const worldPos = mesh.getAbsolutePosition().clone();
    mesh.setParent(null);
    mesh.position.copyFrom(worldPos);

    const outward = worldPos.subtract(Vector3.Zero()).normalize();
    if (meta.grovePart === "fungus-cap" || meta.shard) {
      mesh.position.addInPlace(outward.scale(0.4));
      mesh.rotation.z += 0.6;
    } else if (meta.grovePart === "branch" || meta.grovePart === "foliage") {
      mesh.rotation.x += 0.9;
      mesh.position.y = Math.max(0.3, mesh.position.y - 0.5);
    } else {
      mesh.position.y = Math.max(0.2, mesh.position.y * 0.5);
    }

    // Soft despawn motion
    let t = 0;
    const observer = scene.onBeforeRenderObservable.add(() => {
      t += scene.getEngine().getDeltaTime() / 1000;
      mesh.position.y -= 1.6 * scene.getEngine().getDeltaTime() / 1000;
      mesh.rotation.x += 0.4 * scene.getEngine().getDeltaTime() / 1000;
      if (t > 2.2) {
        scene.onBeforeRenderObservable.remove(observer);
        try {
          mesh.dispose();
        } catch (_) {}
      }
    });

    api.brokenCount++;
    api.lastAction = `broke ${meta.grovePart || mesh.name}`;
    onAction(api.lastAction);
  });

  // Touch-friendly: ensure picks work
  void canvas;
  return api;
}
