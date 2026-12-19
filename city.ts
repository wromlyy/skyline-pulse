import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three/webgpu";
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
function facade(i: number) {
  const glass = i < 3;
  return paint(512, 1024, (c) => {
    c.fillStyle = [
      "#414560",
      "#354761",
      "#655973",
      "#673f51",
      "#766862",
      "#534a63",
    ][i];
    c.fillRect(0, 0, 512, 1024);
    for (let j = 0; j < 32; j++)
      for (let k = 0; k < 16; k++) {
        let x = k * 32,
          y = j * 32,
          p = glass ? 1 : 6,
          f = glass ? 1 : 5;
        c.fillStyle = "#111528";
        c.fillRect(x + p, y + f, 32 - p * 2, 32 - 2 * f);
        const lit = rand() < 0.21;
        c.fillStyle = lit
          ? ["#ffbb7b", "#fff6d3", "#ffc7ac", "#a0e6ff"][Math.floor(rand() * 4)]
          : ["#242d50", "#28314c", "#5d647b", "#485876"][
              Math.floor(rand() * 4)
            ];
        c.fillRect(x + p + 1, y + f + 2, 30 - p * 2, 29 - 2 * f);
        c.fillStyle = "#0d122754";
        c.fillRect(x + 15, y + f, 2, 32 - 2 * f);
        c.fillRect(x + p, y + f, 32 - p * 2, rand() * 12);
        if (!glass) {
          c.fillStyle = "#e1c7b366";
          c.fillRect(x + 3, y + 27, 26, 2);
        }
        if (lit) {
          c.fillStyle = "#242441aa";
          c.fillRect(x + 9, y + 17, rand() * 15, 10);
        }
      }
    for (let j = 0; j < 30000; j++) {
      c.fillStyle = rand() < 0.5 ? "#fff1" : "#0002";
      c.fillRect(rand() * 512, rand() * 1024, 2, 2);
    }
  });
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
  const fog = (scene.fog = new T.FogExp2(0xf297a7, 0.003));
  const skytex = paint(2048, 1024, (c) => {
    let g = c.createLinearGradient(0, 130, 0, 600);
    ["#241b59", "#5b5392", "#c287b0", "#ffb18e", "#fe7366"].forEach(
      (color, i) => g.addColorStop([0, 0.37, 0.66, 0.82, 1][i], color),
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 700; i++) {
      let x = rand() * 2048,
        y = rand() * 370 + 100;
      c.fillStyle = rand() < 0.5 ? "#ffdfcf12" : "#75549811";
      for (let j = 0; j < 9; j++) {
        c.beginPath();
        c.ellipse(
          x + rand() * 125,
          y + rand() * 10,
          rand() * 82,
          rand() * 6,
          0.02,
          0,
          7,
        );
        c.fill();
      }
    }
  });
  const sky = new T.Mesh(
    new T.SphereGeometry(1480, 48, 36),
    new T.MeshBasicMaterial({
      map: skytex,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  sky.renderOrder = -5;
  scene.add(sky);
  const glow = paint(256, 256, (c) => {
    let g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#fffbe1");
    g.addColorStop(0.23, "#ffffe9");
    g.addColorStop(0.24, "#ff965abf");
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
  disc.scale.setScalar(650);
  const hemi = new T.HemisphereLight(0xffedff, 0x9b87db, 1.8),
    sun = new T.DirectionalLight(0xffb16f, 3);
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
  sun.shadow.normalBias = 0.09;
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
  const road = paint(1024, 1024, (c) => {
    c.fillStyle = "#333447";
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 80000; i++) {
      c.fillStyle = rand() < 0.5 ? "#0002" : "#fff1";
      c.fillRect(rand() * 1024, rand() * 1024, 3, 3);
    }
    for (let i = 0; i < 4; i++) {
      c.translate(1024, 0);
      c.rotate(Math.PI / 2);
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
    c.fillStyle = "#868193";
    c.fillRect(123, 123, 778, 778);
    c.strokeStyle = "#4c4b664a";
    for (let j = 0; j < 25; j++)
      for (let k = 0; k < 25; k++)
        c.strokeRect(124 + j * 31, 124 + k * 31, 31, 31);
  });
  road.repeat.set(24, 36);
  const ground = new T.Mesh(
    new T.PlaneGeometry(1536, 2304),
    new T.MeshStandardMaterial({ map: road, roughness: 0.76 }),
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
  const mats = Array.from({ length: 6 }, (_, i) => {
    let map = facade(i);
    return new T.MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: 0xffddbd,
      emissiveIntensity: 0.32,
      metalness: i < 3 ? 0.55 : 0.1,
      roughness: i < 3 ? 0.21 : 0.72,
    });
  });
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
          world.createCollider(
            R.ColliderDesc.cuboid(w, h / 2, w).setTranslation(x, h / 2, z),
          );
          lots[(h > 76 ? 0 : 3) + Math.floor(rand() * 3)].push([
            x,
            h / 2,
            z,
            2 * w,
            h,
            2 * w,
          ]);
          roofs.push([
            x,
            h - 0.19,
            z,
            w * 2 + 0.45,
            0.44,
            w * 2 + 0.45,
            0x635e72,
          ]);
          if (h > 110) {
            roofs.push(
              [x, h + 3, z, 21, 6, 20, 0x58516b],
              [x, h + 7, z, 15, 3, 14, 0x433c5b],
              [x, h + 16, z, 0.6, 20, 0.6, 0x726a81],
            );
            world.createCollider(
              R.ColliderDesc.cuboid(10.5, 4.25, 10).setTranslation(
                x,
                h + 4.25,
                z,
              ),
            );
          }
          for (let k = 0; k < 5; k++)
            detail.push([
              x + rand() * 20 - 10,
              h + 0.65,
              z + rand() * 20 - 10,
              3,
              1.3,
              2,
              0x99929a,
            ]);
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
        if (l.length) batch(g, l, mats[i]);
      });
      batch(g, roofs, plain);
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
      for (let z of [-9, 9]) bridge.push([s * i, 25, z, 6, 64, 4, 0xb35342]);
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
    sky.material.color
      .set(0x34286a)
      .lerp(new T.Color(wet ? 0x9498be : 0xffffff), t);
    fog.color.set(0x29214c).lerp(new T.Color(wet ? 0x8e82a8 : 0xf5a6ad), t);
    fog.density =
      (mist ? 0.006 : wet ? 0.004 : 0.00265) + (q === 1 ? 0.0017 : 0);
    disc.position.copy(cam).add(new V(-430, day * 800, -970));
    disc.visible = !wet && day > -0.12;
    sun.position.copy(p).add(new V(-83, Math.max(45, day * 162), -148));
    sun.target.position.copy(p);
    sun.intensity = wet ? 0.4 : 3.1 * t;
    hemi.intensity = 0.68 + t * 1.22;
    ground.material.roughness = wet ? 0.18 : 0.76;
    rain.visible = wet;
    rain.position.copy(cam);
    rain.position.y -= 12 + ((time * 22) % 17);
    mats.forEach((m) => (m.emissiveIntensity = 0.22 + (1 - t) * 0.58));
    chunks.forEach(({ g, near, x, z }) => {
      let d = Math.hypot(p.x - x, p.z - z);
      g.visible = d < (q <= 2 ? 670 : 1080);
      near.visible = d < (q <= 2 ? 300 : 460);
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
