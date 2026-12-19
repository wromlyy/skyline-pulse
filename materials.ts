import * as T from "three/webgpu";
import { paint } from "./city";
export async function materials() {
  const loader = new T.TextureLoader();
  async function fetch(name: string, repeatX = 1, repeatY = 1) {
    const t = await loader.loadAsync("./materials/" + name + ".webp");
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    t.repeat.set(repeatX, repeatY);
    if (!name.endsWith("_nor_gl") && !name.endsWith("_Rough"))
      t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const [sky, brick, concrete, rough, normal, asphalt, roadRough, roadNormal] =
    await Promise.all([
      fetch("sky"),
      fetch("factory_brick_Diffuse"),
      fetch("concrete_floor_worn_02_Diffuse", 6, 6),
      fetch("concrete_floor_worn_02_Rough", 6, 6),
      fetch("concrete_floor_worn_02_nor_gl", 6, 6),
      fetch("asphalt_02_Diffuse"),
      fetch("asphalt_02_Rough", 144, 216),
      fetch("asphalt_02_nor_gl", 144, 216),
    ]);
  const roof = new T.MeshStandardMaterial({
    map: concrete,
    roughnessMap: rough,
    normalMap: normal,
    normalScale: new T.Vector2(0.78, 0.78),
  });
  return { sky, brick, roof, asphalt, roadRough, roadNormal };
}
// Independent noise for facade details, so building positions stay stable across versions.
let seed = 43981;
function r() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
export function facade(i: number, brick: T.Texture) {
  const glass = i < 3;
  const light = paint(512, 1024, (c) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, 512, 1024);
  });
  const e = light.image.getContext("2d")!;
  const density = matchMedia("(pointer:coarse)").matches ? 1 : 2;
  const map = paint(512 * density, 1024 * density, (c) => {
    c.scale(density, density);
    c.fillStyle = [
      "#4b5e7b",
      "#2f4659",
      "#8d7480",
      "#693c38",
      "#a58879",
      "#696270",
    ][i];
    c.fillRect(0, 0, 512, 1024);
    if (!glass) {
      c.globalCompositeOperation = "overlay";
      for (let y = 0; y < 1024; y += 128)
        for (let x = 0; x < 512; x += 128)
          c.drawImage(brick.image, x, y, 128, 128);
      c.globalCompositeOperation = "source-over";
    }
    for (let row = 0; row < 32; row++) {
      const warm = r() < 0.55;
      let office = r() < 0.3;
      for (let j = 0; j < 16; j++) {
        if (r() < 0.28) office = r() < 0.3;
        const x = 32 * j,
          y = 32 * row,
          w = glass ? 30 : 20,
          h = glass ? 27 : 22;
        const left = x + 16 - w / 2,
          top = y + 16 - h / 2;
        const lit = glass ? office && r() > 0.16 : r() < 0.23;
        const shade = glass
          ? Math.round(51 + 44 * r())
          : Math.round(31 + 20 * r());
        c.fillStyle = "#161625";
        c.fillRect(left - 1, top - 1, w + 2, h + 2);
        const g = c.createLinearGradient(0, top, 0, top + h);
        const lamp = warm ? "#ffb168" : "#ffdfb0";
        g.addColorStop(
          0,
          lit
            ? lamp
            : "rgb(" + shade + "," + (shade + 14) + "," + (shade + 32) + ")",
        );
        g.addColorStop(1, lit ? "#744943" : "#172034");
        c.fillStyle = g;
        c.fillRect(left, top, w, h);
        if (lit) {
          c.fillStyle = "#fffbc3";
          c.fillRect(left + 3, top + 2, 6, 0.7);
          c.fillRect(left + w - 8, top + 2, 5, 0.55);
          for (let k = 0; k < 5; k++) {
            const height = 2 + r() * 6;
            c.fillStyle = "#322136a6";
            c.fillRect(
              left + r() * (w - 5),
              top + h - height,
              3 + r() * 2,
              height,
            );
          }
        }
        const blinds = Math.floor(r() ** 3 * h);
        c.fillStyle = lit ? "#ffd3928a" : "#a1acbc33";
        c.fillRect(left, top, w, blinds);
        c.fillStyle = "#11132352";
        for (let y = 0; y < blinds; y += 1.45)
          c.fillRect(left, top + y, w, 0.48);
        c.fillStyle = "#141c2b";
        c.fillRect(x + 15.6, top, 0.85, h);
        c.fillRect(left, top + (glass ? 6 : 10), w, 0.75);
        c.fillStyle = "#ffeece70";
        c.fillRect(left - 0.5, top + h + 0.8, w + 1, 0.64);
        if (!glass) {
          c.fillStyle = "#1e14229c";
          c.fillRect(left - 2, top + h + 1, w + 4, 2.6);
          c.fillStyle = "#b89c94";
          c.fillRect(left - 2, top + h + 1, w + 4, 1.2);
        }
        if (lit)
          e.drawImage(
            c.canvas,
            left * density,
            top * density,
            w * density,
            h * density,
            left,
            top,
            w,
            h,
          );
      }
    }
    const grad = c.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, "#e3a8bb26");
    grad.addColorStop(0.56, "#221d350d");
    grad.addColorStop(1, "#11132d88");
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 1024);
  });
  light.needsUpdate = true;
  return new T.MeshStandardMaterial({
    map,
    emissiveMap: light,
    emissive: 0xffe6c9,
    emissiveIntensity: 0.6,
    metalness: glass ? 0.59 : 0.04,
    roughness: glass ? 0.145 : 0.77,
  });
}
// Merge walls by material per district. A storey occupies four metres on every facade.
export function walls(
  group: T.Group,
  data: [number, number, number, number, number, number, number?, number?][],
  mat: T.Material,
) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    colors: number[] = [];
  for (const [x, , z, w, h] of data) {
    const start = Math.floor(r() * 24) / 32;
    const brightness = 0.79 + 0.36 * r();
    for (let i = 0; i < 4; i++) {
      const u = Math.cos((i * Math.PI) / 2),
        v = Math.sin((i * Math.PI) / 2),
        base = pos.length / 3;
      for (let k = 0; k < 4; k++) {
        const side = k === 0 || k === 3 ? -1 : 1,
          y = k < 2 ? 0 : h;
        pos.push(x + ((u * side - v) * w) / 2, y, z + ((v * side + u) * w) / 2);
        uv.push((side + 1) / 2, start + y / 128);
        const ao = brightness * (y ? 0.99 : 0.55);
        colors.push(ao, ao, ao);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  mat.vertexColors = true;
  const mesh = new T.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}
