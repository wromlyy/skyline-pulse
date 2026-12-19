import R from "@dimforge/rapier3d-compat";
import { Vector3 } from "three/webgpu";

// Rapier queries and player contacts use the same dimensions in metres.
export type Solid = {
  x: number;
  z: number;
  rx: number;
  rz: number;
  bottom: number;
  top: number;
};
const grid = new Map<number, Solid[]>();
export const anchors: Solid[] = [];
const key = (i: number, j: number) => i * 512 + j;
export function clearSolids() {
  grid.clear();
  anchors.length = 0;
}
export function addSolid(
  world: R.World,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  hook = false,
) {
  const box = { x, z, rx: w / 2, rz: d / 2, bottom: y - h / 2, top: y + h / 2 };
  world.createCollider(
    R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z),
  );
  if (hook) anchors.push(box);
  for (
    let i = Math.floor((x - w / 2 - 1) / 32);
    i <= Math.floor((x + w / 2 + 1) / 32);
    i++
  )
    for (
      let j = Math.floor((z - d / 2 - 1) / 32);
      j <= Math.floor((z + d / 2 + 1) / 32);
      j++
    ) {
      const hash = key(i, j);
      if (!grid.has(hash)) grid.set(hash, []);
      grid.get(hash)!.push(box);
    }
}
const empty: Solid[] = [];
export const nearby = (p: Vector3) =>
  grid.get(key(Math.floor(p.x / 32), Math.floor(p.z / 32))) ?? empty;
