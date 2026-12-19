import { materials, facade, walls } from "./materials";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three/webgpu";
import { addSolid, clearSolids } from "./solids";
import R from "@dimforge/rapier3d-compat";
export const V = T.Vector3,
  clamp = T.MathUtils.clamp;
let seed = 371;
export function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
export function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const a = document.createElement("canvas");
  a.width = w;
  a.height = h;
  draw(a.getContext("2d")!);
  const t = new T.CanvasTexture(a);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const box = new T.BoxGeometry();
export function cube(
  g: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const m = new T.Mesh(box, new T.MeshStandardMaterial({ color: c }));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
type Batch = [number, number, number, number, number, number, number?, number?];
function batch(
  scene: T.Object3D,
  data: Batch[],
  mat: T.Material,
  geo: T.BufferGeometry = box,
) {
  const mesh = new T.InstancedMesh(geo, mat, data.length),
    o = new T.Object3D();
  data.forEach(([x, y, z, w, h, d, c, r], i) => {
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.y = r || 0;
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (c !== undefined) mesh.setColorAt(i, new T.Color(c));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
export interface Block {
  x: number;
  z: number;
  h: number;
  w: number;
}
export const blocks: Block[] = [],
  cell = (x: number, z: number) => blocks.find((b) => b.x === x && b.z === z);
export async function city(scene: T.Scene, world: R.World) {
  clearSolids();
  blocks.length = 0;
  seed = 371;
  const fog = (scene.fog = new T.FogExp2(0xf297a7, 0.003));
  const {
    sky: skytex,
    roof,
    brick,
    asphalt,
    roadRough,
    roadNormal,
  } = await materials();
  seed = 892757638;
  const sky = new T.Mesh(
    new T.SphereGeometry(1480, 48, 36),
    new T.MeshBasicMaterial({
      map: skytex,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  sky.rotation.y = 1.03;
  sky.renderOrder = -5;
  scene.add(sky);
  const glow = paint(256, 256, (c) => {
    let g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#fffbe1");
    g.addColorStop(0.109, "#ffffe9");
    g.addColorStop(0.119, "#ff985ec2");
    g.addColorStop(1, "#ff524000");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  const disc = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      fog: false,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(disc);
  disc.scale.setScalar(610);
  const hemi = new T.HemisphereLight(0xe2e7ff, 0x846eb0, 1.8),
    sun = new T.DirectionalLight(0xffbc80, 3);
  scene.add(hemi, sun, sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -82,
    right: 82,
    top: 82,
    bottom: -82,
    near: 1,
    far: 500,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.048;
  sun.shadow.bias = -0.00016;
  sun.shadow.mapSize.setScalar(1024);
  const env = paint(512, 256, (c) => {
    c.drawImage(skytex.image, 0, 0, 512, 256);
    for (let i = 0; i < 150; i++) {
      c.fillStyle = ["#3a3156", "#515473", "#24233a"][i % 3];
      c.fillRect(rand() * 512, 100 + 60 * rand(), 10, 175);
    }
  });
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = env;
  scene.environmentIntensity = 0.65;
  const road = paint(2048, 2048, (c) => {
    c.scale(2, 2);
    c.fillStyle = "#333447";
    c.fillRect(0, 0, 1024, 1024);
    c.globalAlpha = 0.84;
    for (let x = 0; x < 6; x++)
      for (let y = 0; y < 6; y++)
        c.drawImage(asphalt.image, (x * 1024) / 6, (y * 1024) / 6, 171, 171);
    c.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      c.translate(1024, 0);
      c.rotate(Math.PI / 2);
      c.fillStyle = "#0b08121d";
      for (let k of [16, 44, 77, 101]) c.fillRect(0, k, 1024, 9);
      c.fillStyle = "#a99eaf";
      c.fillRect(120, 120, 784, 6);
      c.fillStyle = "#f5b040";
      c.fillRect(150, 1, 724, 3);
      c.fillStyle = "#ded5d7";
      for (let j = 0; j < 10; j++) {
        c.fillRect(160 + j * 72, 62, 32, 3);
        c.fillRect(128, j * 12, 32, 6);
        c.fillRect(128, 1018 - j * 12, 32, 6);
      }
    }
    c.fillStyle = "#868193ce";
    c.fillRect(123, 123, 778, 778);
    c.strokeStyle = "#4c4b664a";
    for (let j = 0; j < 25; j++)
      for (let k = 0; k < 25; k++)
        c.strokeRect(124 + j * 31, 124 + k * 31, 31, 31);
  });
  road.repeat.set(24, 36);
  const ground = new T.Mesh(
    new T.PlaneGeometry(1536, 2304),
    new T.MeshStandardMaterial({
      map: road,
      roughness: 0.8,
      normalMap: roadNormal,
      roughnessMap: roadRough,
      normalScale: new T.Vector2(0.45, 0.45),
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const water = cube(scene, 0x41476b, 0, -2, 0, 5000, 2, 5000);
  water.material.roughness = 0.18;
  water.material.metalness = 0.55;
  world.createCollider(
    R.ColliderDesc.cuboid(768, 1, 1152).setTranslation(0, -1, 0),
  );
  // Retain the original street grid and all existing save coordinates.
  seed = 181019176;
  const mats = Array.from({ length: 6 }, (_, i) => facade(i, brick));
  const trim = new T.MeshStandardMaterial({ metalness: 0.52, roughness: 0.34 });
  const lamps = new T.MeshBasicMaterial({ color: 0xffe3bd });
  const tankGeom = new T.CylinderGeometry(0.5, 0.5, 1, 14);
  const coneGeom = new T.ConeGeometry(0.5, 1, 14);
  const plain = new T.MeshStandardMaterial(),
    leaf = new T.IcosahedronGeometry(1, 1);
  const signage = paint(1024, 96, (c) => {
    c.fillStyle = "#151531";
    c.fillRect(0, 0, 1024, 96);
    c.fillStyle = "#ff5871";
    c.fillRect(0, 1, 1024, 4);
    c.fillStyle = "#ffdaba";
    c.font = "bold 45px sans-serif";
    c.fillText("DELI    /    24H      •      BROOKLYN COFFEE", 34, 64);
  });
  const shop = new T.MeshBasicMaterial({ map: signage });
  let chunks: { g: T.Group; near: T.Group; x: number; z: number }[] = [];
  for (let a = -12; a < 12; a += 6) {
    for (let b = -18; b < 18; b += 6) {
      const g = new T.Group(),
        near = new T.Group();
      g.add(near);
      scene.add(g);
      chunks.push({ g, near, x: (a + 3) * 64, z: (b + 3) * 64 });
      let lots: Batch[][] = mats.map(() => []),
        roofs: Batch[] = [],
        slabs: Batch[] = [],
        ribs: Batch[] = [],
        tanks: Batch[] = [],
        caps: Batch[] = [],
        lit: Batch[] = [],
        detail: Batch[] = [],
        trees: Batch[] = [],
        sign: Batch[] = [];
      for (let i = a; i < a + 6; i++)
        for (let j = b; j < b + 6; j++) {
          let x = i * 64 + 32,
            z = j * 64 + 32,
            park = (i >= -4 && i <= -2 && j >= -6 && j <= -2) || rand() < 0.07;
          if (
            (i === 0 && j === 0) ||
            (i === -1 && j === 0) ||
            (i === 0 && j === -1)
          )
            park = false;
          if (park) {
            roofs.push([x, 0.01, z, 46, 0.04, 46, 0x446451]);
            for (let k = 0; k < 22; k++) {
              let u = x + rand() * 42 - 21,
                v = z + rand() * 42 - 21;
              detail.push([u, 2, v, 0.44, 4, 0.44, 0x573b41]);
              trees.push([
                u,
                4,
                v,
                2.3,
                3,
                2.3,
                rand() < 0.5 ? 0x3e7959 : 0x788840,
              ]);
            }
            continue;
          }
          let h =
              i === 0 && j === 0
                ? 48
                : Math.round(7 + rand() ** 2 * (Math.abs(j) < 9 ? 38 : 21)) * 4,
            w = i === 0 && j === 0 ? 22 : 18 + Math.floor(rand() * 5);
          blocks.push({ x, z, h, w });
          addSolid(world, x, h / 2, z, w * 2, h, w * 2, true);
          lots[(h > 76 ? 0 : 3) + Math.floor(rand() * 3)].push([
            x,
            h / 2,
            z,
            2 * w,
            h,
            2 * w,
          ]);
          slabs.push([
            x,
            h - 0.19,
            z,
            w * 2 + 0.45,
            0.44,
            w * 2 + 0.45,
            0xb4a9ba,
          ]);
          const design = Math.abs(i * 7 + j * 3) % 5;
          const edge = h > 76 ? 0x52617a : 0x8e807b;
          for (let face of [-1, 1]) {
            const band = (
              y: number,
              t: number,
              color: number,
              depth = 0.33,
            ) => {
              ribs.push(
                [x, y, z + face * w, w * 2 + 0.25, t, depth, color],
                [x + face * w, y, z, depth, t, w * 2 + 0.25, color],
              );
            };
            band(h - 0.6, 0.65, edge, 0.78);
            band(h - 1.8, 0.28, edge);
            band(5.6, 0.53, 0x49445a, 0.86);
            if (h > 76) {
              for (let u = -w; u <= w; u += w / (design === 2 ? 4 : 2)) {
                ribs.push(
                  [x + u, h / 2, z + face * w, 0.36, h, 0.51, edge],
                  [x + face * w, h / 2, z + u, 0.51, h, 0.36, edge],
                );
              }
              for (let y = 20; y < h - 5; y += design === 4 ? 12 : 28)
                band(y, 0.42, edge);
            } else {
              band(9, 0.35, edge);
              band(h - 5, 0.24, edge);
              for (let u of [-w, w])
                ribs.push([x + u, h / 2, z + face * w, 0.73, h, 0.73, edge]);
            }
            if (h > 90 && design < 3)
              lit.push(
                [x, h - 1.3, z + face * (w + 0.22), w * 2, 0.18, 0.14],
                [x + face * (w + 0.22), h - 1.3, z, 0.14, 0.18, w * 2],
              );
          }
          if (h <= 76 && design <= 1) {
            const u = x - w + 6,
              v = z + w - 6;
            tanks.push([u, h + 5.2, v, 4.7, 5.8, 4.7, 0x775443]);
            caps.push([u, h + 8.94, v, 5.4, 1.7, 5.4, 0x3b394b]);
            for (let a of [-1, 1])
              for (let b of [-1, 1])
                ribs.push([
                  u + a * 1.42,
                  h + 1.3,
                  v + b * 1.42,
                  0.18,
                  2.6,
                  0.18,
                  0x322937,
                ]);
            for (let k = 0; k < 5; k++)
              tanks.push([
                u,
                h + 2.6 + k * 1.28,
                v,
                4.85,
                0.12,
                4.85,
                0x302537,
              ]);
            addSolid(world, u, h + 4.1, v, 4.65, 8.2, 4.65, true);
          }
          if (h > 110) {
            lit.push([x, h + 26, z, 0.7, 0.88, 0.7]);
            for (let k = 0; k < 3; k++)
              ribs.push([
                x,
                h + 2 + k * 2.8,
                z,
                21.6 - k * 1.7,
                0.48,
                20.6 - k * 1.7,
                edge,
              ]);

            roofs.push(
              [x, h + 3, z, 21, 6, 20, 0x58516b],
              [x, h + 7, z, 15, 3, 14, 0x433c5b],
              [x, h + 16, z, 0.6, 20, 0.6, 0x726a81],
            );
            addSolid(world, x, h + 3, z, 21, 6, 20, true);
            addSolid(world, x, h + 7.25, z, 15, 2.5, 14, true);
            addSolid(world, x, h + 17.25, z, 0.6, 17.5, 0.6);
          }
          for (let k = 0; k < 5; k++) {
            const u = x + rand() * 20 - 10,
              v = z + rand() * 20 - 10;
            if (h > 110) continue;
            detail.push(
              [u, h + 0.65, v, 3, 1.3, 2, 0x9496a3],
              [u, h + 1.31, v, 2.7, 0.08, 1.76, 0x464858],
              [u, h + 0.62, v + 1, 2.8, 0.9, 0.05, 0x383944],
            );
            for (let k = 0; k < 4; k++)
              detail.push([
                u,
                h + 0.33 + k * 0.18,
                v + 1.04,
                2.81,
                0.055,
                0.06,
                0x777d8a,
              ]);
            addSolid(world, u, h + 0.65, v, 3, 1.3, 2);
          }
          for (let s of [-1, 1]) {
            sign.push(
              [x, 4, z + s * w, 29, 2.65, 0.42],
              [x + s * w, 4, z, 0.42, 2.65, 29],
            );
            detail.push(
              [x + s * 25, 3, z + 17, 0.14, 6, 0.14, 0x292843],
              [x + s * 25, 6, z + 17, 1.4, 0.25, 0.6, 0xffdaa8],
              [x + 16, 1, z + s * 23, 3, 2, 1.3, 0x376068],
            );
          }
        }
      lots.forEach((l, i) => {
        if (l.length) walls(g, l, mats[i]);
      });
      batch(g, roofs, plain);
      batch(g, slabs, roof);
      batch(near, ribs, trim);
      if (lit.length) batch(g, lit, lamps).castShadow = false;
      if (tanks.length) {
        batch(g, tanks, plain, tankGeom);
        batch(g, caps, trim, coneGeom);
      }
      batch(near, detail, plain);
      batch(near, sign, shop);
      if (trees.length) batch(g, trees, plain, leaf);
    }
    await new Promise((r) => setTimeout(r, 1));
  }
  const bridge: Batch[] = [];
  for (let s of [-1, 1]) {
    bridge.push([s * 1040, -1, 0, 544, 2, 18, 0x62596a]);
    world.createCollider(
      R.ColliderDesc.cuboid(272, 1, 9).setTranslation(s * 1040, -1, 0),
    );
    for (let i of [870, 1190]) {
      bridge.push(
        [s * i, 53, 0, 7, 5, 22, 0xa74842],
        [s * i, 39, 0, 7, 4, 22, 0xa74842],
      );
      for (let y of [39, 53])
        addSolid(world, s * i, y, 0, 7, y === 39 ? 4 : 5, 22, true);
      for (let z of [-9, 9]) {
        bridge.push([s * i, 25, z, 6, 64, 4, 0xb35342]);
        addSolid(world, s * i, 25, z, 6, 64, 4, true);
      }
    }
    for (let k = 770; k < 1312; k += 6) {
      let h = 8 + 46 * ((k - 1030) / 160) ** 2;
      if (k < 870 || k > 1190)
        h = 54 - Math.abs(Math.abs(k - 1030) - 160) * 0.38;
      for (let z of [-9, 9])
        bridge.push(
          [s * k, h / 2, z, 0.23, h, 0.23, 0x964449],
          [s * k, h, z, 6.1, 0.9, 0.8, 0xc55755],
        );
    }
  }
  batch(scene, bridge, plain);
  const shell = new RoundedBoxGeometry(1, 1, 1, 1, 0.14);
  const traffic = Array.from({ length: 160 }, (_, i) => ({
    x: ((i % 21) - 10) * 64 + (i % 2 ? 4 : -4),
    z: rand() * 2200 - 1100,
    s: i % 2 ? 1 : -1,
  }));
  const cars = batch(
    scene,
    traffic.map((t, i) => [
      t.x,
      0.64,
      t.z,
      2,
      1.1,
      4.5,
      [0xffb52a, 0x911834, 0x657089, 0xeeeeee, 0x2a2935][i % 5],
    ]),
    plain,
    shell,
  );
  const tops = batch(
    scene,
    traffic.map((t) => [t.x, 1.35, t.z, 1.75, 0.75, 2.7]),
    new T.MeshStandardMaterial({ color: 0x383958, metalness: 0.6 }),
    shell,
  );
  const wheels = batch(
    scene,
    traffic.flatMap((t) =>
      [-1, 1].map((s): Batch => [t.x, 0.4, t.z + s * 1.39, 2.12, 0.74, 0.76]),
    ),
    new T.MeshStandardMaterial({ color: 0x171728 }),
    new T.CylinderGeometry(0.5, 0.5, 1, 10).rotateZ(Math.PI / 2),
  );
  const lights = batch(
    scene,
    traffic.flatMap((t) =>
      [-1, 1].map((s): Batch => [
        t.x,
        0.7,
        t.z + s * 2.25,
        1.66,
        0.18,
        0.08,
        s === t.s ? 0xfff9c4 : 0xff1934,
      ]),
    ),
    new T.MeshBasicMaterial(),
  );
  const walkers = Array.from({ length: 125 }, (_, i) => ({
    x: ((i % 19) - 9) * 64 + (i % 2 ? 9 : -9),
    z: rand() * 2080 - 1040,
    s: i % 2 ? 1 : -1,
  }));
  const people = batch(
      scene,
      walkers.map(() => [0, 0, 0, 0.32, 0.53, 0.23, (rand() * 0xffffff) | 0]),
      plain,
      leaf,
    ),
    heads = batch(
      scene,
      walkers.map(() => [0, 0, 0, 0.2, 0.22, 0.2, 0xbd8769]),
      plain,
      leaf,
    );
  const rainPos = new Float32Array(2200 * 6);
  for (let i = 0; i < rainPos.length; i += 6) {
    rainPos[i] = rand() * 48 - 24;
    rainPos[i + 1] = rand() * 50;
    rainPos[i + 2] = rand() * 48 - 24;
    rainPos[i + 3] = rainPos[i] + 0.06;
    rainPos[i + 4] = rainPos[i + 1] + 0.75;
    rainPos[i + 5] = rainPos[i + 2];
  }
  const rain = new T.LineSegments(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(rainPos, 3),
    ),
    new T.LineBasicMaterial({
      color: 0xbcd8ff,
      transparent: true,
      opacity: 0.45,
    }),
  );
  scene.add(rain);
  const legs = batch(
    scene,
    walkers.flatMap((t) =>
      [-1, 1].map((s): Batch => [t.x + s * 0.12, 0.36, t.z, 0.19, 0.73, 0.2]),
    ),
    new T.MeshStandardMaterial({ color: 0x1f263f }),
  );
  const matrix = new T.Matrix4();
  function move(
    m: T.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
  ) {
    m.getMatrixAt(i, matrix);
    matrix.setPosition(x, y, z);
    m.setMatrixAt(i, matrix);
  }
  world.step();
  return function update(
    p: T.Vector3,
    cam: T.Vector3,
    time: number,
    dt: number,
    weather: number,
    q: number,
  ) {
    let day = Math.sin(time * 0.013 + 0.22),
      t = clamp(0.55 + day * 1.1, 0, 1),
      wet = weather === 2 || (!weather && time % 165 > 115),
      mist = weather === 3 || (!weather && time % 165 > 90 && !wet);
    sky.position.copy(cam);
    sky.position.y += 119;
    scene.environmentIntensity = 0.22 + t * 0.82;
    roof.roughness = wet ? 0.27 : 0.87;
    ground.material.metalness = wet ? 0.4 : 0.07;
    sky.material.color
      .set(0x2f3675)
      .lerp(new T.Color(wet ? 0x8494b9 : 0xffddde), t);
    fog.color.set(0x29214c).lerp(new T.Color(wet ? 0x8e82a8 : 0xffb591), t);
    fog.density =
      (mist ? 0.006 : wet ? 0.004 : 0.00233) + (q === 1 ? 0.0017 : 0);
    disc.position.copy(cam).add(new V(-430, day * 800, -970));
    disc.visible = !wet && day > -0.12;
    sun.position.copy(p).add(new V(-83, Math.max(45, day * 162), -148));
    sun.target.position.copy(p);
    sun.intensity = wet ? 0.45 : 4.5 * t;
    hemi.intensity = 0.47 + t * 1.4;
    ground.material.roughness = wet ? 0.18 : 0.76;
    rain.visible = wet;
    rain.position.copy(cam);
    rain.position.y -= 12 + ((time * 22) % 17);
    mats.forEach((m) => (m.emissiveIntensity = 0.56 + (1 - t) * 1.62));
    chunks.forEach(({ g, near, x, z }) => {
      let d = Math.hypot(p.x - x, p.z - z);
      g.visible = d < (q <= 2 ? 670 : 1080);
      near.visible = d < (q <= 2 ? 344 : 492);
    });
    traffic.forEach((v, i) => {
      v.z += dt * 13 * v.s;
      if (Math.abs(v.z) > 1130) v.z *= -0.999;
      move(cars, i, v.x, 0.64, v.z);
      move(tops, i, v.x, 1.34, v.z);
      for (let j = 0; j < 2; j++) {
        move(wheels, 2 * i + j, v.x, 0.4, v.z + (j * 2 - 1) * 1.39);
        move(lights, 2 * i + j, v.x, 0.7, v.z + (j * 2 - 1) * 2.25);
      }
    });
    walkers.forEach((v, i) => {
      v.z += dt * 1.56 * v.s;
      if (Math.abs(v.z) > 1120) v.z *= -0.999;
      let y = 1.03 + Math.sin(time * 9 + i) * 0.052;
      move(people, i, v.x, y, v.z);
      move(heads, i, v.x, y + 0.75, v.z);
      for (let j = 0; j < 2; j++)
        move(
          legs,
          2 * i + j,
          v.x + (j * 2 - 1) * 0.12,
          0.36,
          v.z + Math.sin(time * 7 + i) * (j * 2 - 1) * 0.18,
        );
    });
    for (let m of [cars, tops, people, heads, wheels, lights, legs])
      m.instanceMatrix.needsUpdate = true;
    return wet;
  };
}
