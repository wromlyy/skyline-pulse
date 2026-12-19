import R from "@dimforge/rapier3d-compat";
import { V, blocks, clamp } from "./city";
import { stick, cam, down, pressed, sound } from "./input";
export const worldInit = async () => {
  await R.init();
  return new R.World({ x: 0, y: -26, z: 0 });
};
export const spawn = new V(11.5, 48, 12.5),
  p = spawn.clone(),
  v = new V(),
  forward = new V(),
  aim = new V(),
  wall = new V();
export let anchor: InstanceType<typeof V> | null = null,
  grounded = true,
  climb = false,
  energy = 100,
  dodge = 0,
  flip = 0;
let length = 0,
  lastStep = 0,
  grace = 0,
  boost = 0;
export function reset(pos = spawn) {
  p.copy(pos);
  v.setScalar(0);
  anchor = null;
  grounded = true;
  energy = 100;
  dodge = flip = grace = boost = 0;
  cam.pitch = 0.22;
  cam.yaw = -0.27;
}
export function ray(world: R.World, a: typeof p, b: typeof p) {
  const dir = b.clone().sub(a),
    len = dir.length();
  if (len < 0.001) return null;
  let hit = world.castRay(new R.Ray(a, dir.normalize()), len, true);
  return hit ? a.clone().addScaledVector(dir, hit.timeOfImpact) : null;
}
function attach(world: R.World) {
  let best = -Infinity,
    point = null;
  let start = p.clone();
  start.y += 1.48;
  for (let b of blocks) {
    let dx = b.x - p.x,
      dz = b.z - p.z,
      d = Math.hypot(dx, dz),
      along = forward.x * dx + forward.z * dz;
    if (d > 149 || along < 12 || b.h < start.y + 6) continue;
    let target = new V(b.x, Math.min(b.h - 1, start.y + 62), b.z),
      score =
        (along / d) * 65 -
        Math.abs(along - 69) * 0.43 +
        (target.y - start.y) * 0.69;
    if (score <= best) continue;
    let hit = ray(world, start, target);
    if (hit && hit.y > start.y + 5 && hit.distanceTo(start) > 12) {
      best = score;
      point = hit;
    }
  }
  if (point) {
    anchor = point;
    length = start.distanceTo(point);
    sound.tone(1750, 130, 0.21);
    v.addScaledVector(forward, 9);
    v.y = Math.max(v.y + 6, grounded ? 13 : -14);
    grounded = false;
  }
}
export function step(
  world: R.World,
  dt: number,
  time: number,
  first: boolean,
  blocked: boolean,
) {
  let x = stick.x + Number(down.has("right")) - Number(down.has("left")),
    z = stick.y + Number(down.has("up")) - Number(down.has("down"));
  forward.set(Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  aim
    .set(-forward.z * x, 0, forward.x * x)
    .addScaledVector(forward, z)
    .clampLength(0, 1);
  const fast = down.has("run") && energy > 1;
  energy = clamp(energy + dt * (fast ? -7 : 15), 0, 100);
  dodge = Math.max(0, dodge - dt);
  flip = Math.max(0, flip - dt);
  grace = Math.max(0, grace - dt);
  boost -= dt;
  if (first && pressed.has("evade") && energy >= 16 && dodge <= 0) {
    energy -= 16;
    dodge = 0.42;
    v.copy(aim.lengthSq() ? aim : new V(-forward.z, 0, forward.x))
      .normalize()
      .multiplyScalar(19);
    v.y = 3;
    sound.tone(420, 40, 0.2);
  }
  if (!down.has("web") || blocked) {
    if (anchor) {
      v.y += 3;
      boost = 0.32;
    }
    anchor = null;
  } else if (!anchor && first && boost <= 0) {
    attach(world);
    if (!anchor) boost = 0.15;
  }
  if (first && pressed.has("jump")) {
    if (grounded || climb || grace > 0) {
      v.y = 15;
      if (climb) {
        v.addScaledVector(wall, 12);
        boost = 0.28;
      }
      grounded = false;
      grace = 0;
      sound.tone(130, 410, 0.15);
    } else if (energy >= 20 && flip <= 0) {
      energy -= 20;
      flip = 0.64;
      anchor = null;
      v.y = Math.max(7, v.y + 6);
      v.addScaledVector(forward, 6);
      boost = 0.32;
    }
  }
  if (grounded) grace = 0.09;
  if (anchor) {
    const dir = anchor.clone().sub(p);
    dir.y -= 1.45;
    length = Math.max(7, length - dt * (fast ? 17 : 6));
    v.addScaledVector(forward, dt * (fast ? 24 : 14)).addScaledVector(
      aim,
      dt * 17,
    );
    v.addScaledVector(dir.normalize(), dt * 9);
    if (dir.dot(forward) < -0.5 && v.y > 0) {
      anchor = null;
      boost = 0.07;
      v.y += 3;
    }
  } else if (boost <= 0 && dodge <= 0) {
    if (grounded) {
      let rate = 1 - Math.exp(-dt * 14);
      v.x += ((fast ? 15 : 8) * aim.x - v.x) * rate;
      v.z += ((fast ? 15 : 8) * aim.z - v.z) * rate;
    } else v.addScaledVector(aim, dt * (fast ? 27 : 16));
  }
  v.y -= dt * 26;
  v.multiplyScalar(Math.exp(-dt * 0.104));
  v.clampLength(0, 59);
  const old = p.clone();
  p.addScaledVector(v, dt);
  if (anchor) {
    let n = p.clone().sub(anchor);
    n.y += 1.45;
    const dist = n.length();
    n.normalize();
    if (dist > length) {
      p.addScaledVector(n, length - dist);
      v.addScaledVector(n, -Math.max(0, v.dot(n)));
    }
  }
  let floor = 0;
  climb = false;
  for (let b of blocks) {
    let dx = p.x - b.x,
      dz = p.z - b.z,
      r = b.w + 0.31;
    if (Math.abs(dx) >= r || Math.abs(dz) >= r) continue;
    let h = b.h;
    if (
      h > 110 &&
      Math.abs(dx) < 10.8 &&
      Math.abs(dz) < 10.3 &&
      old.y >= h - 0.04
    ) {
      r = 10.8;
      h += 8.5;
    }
    if (old.y >= h - 0.08) {
      floor = h;
      continue;
    }
    wall.set(0, 0, 0);
    if (Math.abs(dx) > Math.abs(dz)) {
      wall.x = Math.sign(dx);
      p.x = b.x + wall.x * r;
      v.x = 0;
    } else {
      wall.z = Math.sign(dz);
      p.z = b.z + wall.z * r;
      v.z = 0;
    }
    if (aim.dot(wall) < -0.2 && boost <= 0) {
      climb = true;
      v.y = fast ? 19 : 11;
      anchor = null;
      if (p.y > h - 0.35) {
        p.y = h + 0.02;
        p.addScaledVector(wall, -0.75);
        v.y = 2;
      }
    }
  }
  if (Math.abs(old.x) > 767) p.z = clamp(p.z, -8.45, 8.45);
  if (Math.abs(p.z) > 8.5) p.x = clamp(p.x, -767, 767);
  p.x = clamp(p.x, -1309, 1309);
  p.z = clamp(p.z, -1151, 1151);
  grounded = p.y <= floor + 0.001 && v.y <= 0;
  if (grounded) {
    if (v.y < -5) sound.tone(120, 28, 0.22, 0.42);
    v.y = 0;
    p.y = floor;
    flip = 0;
    if (aim.lengthSq() && time - lastStep > 0.25) {
      sound.tone(85, 43, 0.09, 0.09);
      lastStep = time;
    }
  }
  if (anchor) {
    let a = p.clone();
    a.y += 1.45;
    let obstruction = ray(world, a, anchor);
    if (obstruction && obstruction.distanceTo(anchor) > 0.5) {
      anchor = obstruction;
      length = a.distanceTo(anchor);
    }
  }
}
