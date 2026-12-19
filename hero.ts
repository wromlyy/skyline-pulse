import * as T from "three/webgpu";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { anchor, impact, rope, v as velocity } from "./movement";
import { paint, V } from "./city";
export async function suit() {
  const model = (await new GLTFLoader().loadAsync("./suit.glb?v=2")).scene;
  const weave = paint(256, 256, (c) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "#868e9c";
    c.lineWidth = 1.35;
    for (let i = 0; i < 12; i++) {
      c.beginPath();
      c.moveTo((256 * i) / 12, 0);
      c.lineTo((256 * i) / 12, 256);
      c.stroke();
      for (let j = 0; j < 9; j++) {
        let x = (256 * i) / 12,
          y = j * 32;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 11, y + 9, x + 22, y);
        c.stroke();
      }
    }
    for (let i = 0; i < 256; i += 4)
      for (let j = 0; j < 256; j += 4) {
        c.fillStyle = "#27233a33";
        c.fillRect(i, j, 2, 2);
      }
  });
  model.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = true;
      if (o.material.color.getHex() !== 0xffffff) {
        o.material.map = weave;
        o.material.bumpMap = weave;
        o.material.bumpScale = 0.00072;
        o.material.roughness = 0.51;
        o.material.metalness = 0.12;
      }
    }
  });
  const joint = (name: string) => model.getObjectByName(name)!;
  const icon = paint(256, 256, (c) => {
    c.translate(128, 128);
    c.scale(2.4, 2.4);
    c.fillStyle = "#ff1542";
    c.fill(new Path2D(document.querySelector("#bug path")!.getAttribute("d")!));
    c.strokeStyle = "#fd1044";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, 40, 0, 6);
    c.stroke();
  });
  const spine = joint("spine"),
    head = joint("mask");
  for (let s of [-1, 1]) {
    let geo = new T.PlaneGeometry(0.323, 0.318, 32, 32),
      pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i),
        y = pos.getY(i);
      const ry = 0.14 - 0.52 * y * y + 0.028 * y;
      const rx = 0.224 + 0.15 * y - 1.25 * y * y;
      const contour = ry * Math.sqrt(Math.max(0.01, 1 - (x * x) / (rx * rx)));
      const muscle =
        (s === 1 ? 0.014 : 0.026) *
        Math.exp(
          -((Math.abs(x) - 0.09) ** 2 / 0.0064 + (y - 0.031) ** 2 / 0.0047),
        );
      pos.setZ(i, contour + muscle + 0.008);
    }
    const m = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        map: icon,
        transparent: true,
        alphaTest: 0.2,
        side: T.DoubleSide,
      }),
    );
    m.position.set(0, 0.407, 0);
    m.rotation.y = s < 0 ? Math.PI : 0;
    spine.add(m);
  }
  const hand = joint("elbow2");
  const shoulder = joint("arm2");
  const localAim = new V(),
    down = new V(0, -1, 0);
  const wrist = () => hand.localToWorld(new V(0, -0.35, 0));
  function pose(
    dt: number,
    time: number,
    speed: number,
    air: boolean,
    swing: boolean,
    climb: boolean,
    attack: number,
    dodge: number,
    flip: number,
    combo: number,
    menu: boolean,
  ) {
    const brace = menu ? 0 : impact;
    const arc = swing
      ? Math.atan2(velocity.y, Math.hypot(velocity.x, velocity.z) + 0.01)
      : 0;
    const step = Math.sin(time * 12),
      run = Math.min(1, speed / 7),
      k = 1 - Math.exp(-dt * 16),
      punch = Math.sin(attack * Math.PI);
    function rot(o: T.Object3D, x: number, y = 0, z = 0) {
      o.rotation.x += (x - o.rotation.x) * k;
      o.rotation.y += (y - o.rotation.y) * k;
      o.rotation.z += (z - o.rotation.z) * k;
    }
    spine.position.y =
      0.94 +
      Math.sin(time * 3) * 0.009 -
      (air ? 0.065 : Math.abs(step) * run * 0.045) -
      dodge * 0.27 -
      brace * 0.235;
    rot(
      spine,
      menu
        ? -0.09
        : climb
          ? -0.21
          : swing
            ? -0.29 + arc * 0.54
            : air
              ? -0.6 + Math.min(0, velocity.y) * 0.012
              : -0.09 - run * 0.24 - brace * 0.51,
      dodge * 3 + punch * (combo % 2 ? 0.7 : -0.7) + (menu ? 0.32 : 0),
      swing ? 0.1 + Math.min(rope.tension * 0.001, 0.14) : 0,
    );
    rot(
      head,
      menu ? 0.07 : air ? 0.49 : 0.16,
      menu ? -0.54 + Math.sin(time * 0.65) * 0.1 : 0,
      menu ? -0.18 : 0,
    );
    for (let i of [0, 2]) {
      let s = i - 1,
        v = step * s * run,
        strike = combo % 2 === i / 2 ? punch : 0;
      if (!(swing && i === 2))
        rot(
          joint("arm" + i),
          swing && i === 2
            ? 2.86
            : climb
              ? 1.8 - v
              : air
                ? 0.26 + strike * 1.5
                : -v * 0.87 + strike * 1.65 - 0.12,
          0,
          s *
            (swing && i === 2
              ? 0.23
              : air
                ? 1.23 - punch
                : 0.24 + Math.abs(v) * 0.13),
        );
      rot(
        joint("elbow" + i),
        swing && i === 2
          ? 0.075
          : air
            ? 0.53
            : 0.36 + run * 0.8 - strike * 0.64,
      );
      rot(
        joint("leg" + i),
        air && !climb
          ? (i === 0 ? 1.42 : 0.24) + flip * 0.45 + arc * 0.45
          : 0.14 + v + dodge * 0.88 + brace * 0.86 + (climb ? 0.65 : 0),
        0,
        s * (air && !climb ? 0.39 : 0.19 + dodge * 0.42),
      );
      rot(
        joint("knee" + i),
        air && !climb
          ? i === 0
            ? -1.63
            : -0.74
          : -0.22 - Math.max(0, v) * 0.9 - dodge * 1.2 - brace * 1.46,
      );
    }
    if (swing && anchor) {
      localAim.copy(anchor);
      spine.worldToLocal(localAim).sub(shoulder.position).normalize();
      shoulder.quaternion.slerp(
        new T.Quaternion().setFromUnitVectors(down, localAim),
        1 - Math.exp(-dt * 34),
      );
    }
  }
  return { model, wrist, pose };
}
