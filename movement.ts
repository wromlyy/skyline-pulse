import R from "@dimforge/rapier3d-compat";
import { V, clamp } from "./city";
import { nearby, anchors } from "./solids";
import { stick, cam, down, pressed, sound } from "./input";
export const HZ = 120;
const gravity = 25,
  shoulder = 1.46;
export const worldInit = async () => {
  await R.init();
  return new R.World({ x: 0, y: -gravity, z: 0 });
};
export const spawn = new V(11.5, 48, 12.5),
  p = spawn.clone(),
  v = new V(),
  forward = new V(),
  aim = new V(),
  wall = new V();
export let grounded = true,
  climb = false,
  energy = 100,
  dodge = 0,
  flip = 0,
  impact = 0,
  anchor: typeof p | null = null;
export const rope = { length: 0, tension: 0, slack: 0, age: 0 };
const n = new V(),
  old = new V(),
  start = new V(),
  tangent = new V(),
  offset = new V(),
  candidate = new V();
let lastStep = 0,
  grace = 0,
  wallLock = 0,
  reattach = 0,
  jumpBuffer = 0,
  slide = 0,
  exhausted = false;
function release(delay = 0) {
  anchor = null;
  rope.age = rope.tension = rope.slack = rope.length = 0;
  reattach = delay;
}
export function reset(pos = spawn) {
  p.copy(pos);
  v.setScalar(0);
  wall.setScalar(0);
  aim.setScalar(0);
  release();
  grounded = true;
  climb = exhausted = false;
  energy = 100;
  lastStep = dodge = flip = impact = grace = wallLock = jumpBuffer = slide = 0;
  cam.pitch = 0.22;
  cam.yaw = -0.27;
}
export function ray(world: R.World, a: typeof p, b: typeof p) {
  const dir = offset.subVectors(b, a),
    len = dir.length();
  if (len < 0.001) return null;
  const hit = world.castRay(new R.Ray(a, dir.normalize()), len, true);
  return hit ? a.clone().addScaledVector(dir, hit.timeOfImpact) : null;
}
function chest() {
  start.copy(p);
  start.y += shoulder;
  return start;
}
function attach(world: R.World) {
  let best = -Infinity,
    point: typeof p | null = null;
  const origin = chest();
  // Aim just inside the leading edge. Reject surfaces blocked by nearer buildings.
  for (const b of anchors) {
    const dx = b.x - p.x,
      dz = b.z - p.z,
      along = forward.x * dx + forward.z * dz;
    if (
      along < 9 ||
      along > 167 ||
      b.top < origin.y + 6 ||
      Math.abs(dx) > 170 ||
      Math.abs(dz) > 170
    )
      continue;
    const side = Math.abs(dx * forward.z - dz * forward.x);
    if (side > Math.min(126, along * 1.55 + 42)) continue;
    candidate.set(
      b.x - clamp(dx, -b.rx + 0.22, b.rx - 0.22),
      Math.min(b.top - 0.38, origin.y + 65 - cam.pitch * 20),
      b.z - clamp(dz, -b.rz + 0.22, b.rz - 0.22),
    );
    if (candidate.y < b.bottom) candidate.y = b.top - 0.3;
    const hit = ray(world, origin, candidate);
    if (!hit) continue;
    n.subVectors(hit, origin);
    const dist = n.length(),
      lead = n.dot(forward);
    if (n.y < 5 || dist < 11 || dist > 138 || lead < 6) continue;
    const score =
      (lead / dist) * 29 -
      Math.abs(lead - (34 + v.length() * 0.54)) * 0.52 -
      Math.abs(n.y - 46) * 0.55 -
      side * 0.16;
    if (score > best) {
      best = score;
      point = hit;
    }
  }
  if (!point) return false;
  anchor = point;
  rope.length = origin.distanceTo(point);
  if (grounded || climb) {
    // A push from the supporting surface is only possible at takeoff.
    v.y = 14;
    v.addScaledVector(forward, Math.max(0, 8 - v.dot(forward)));
    grounded = climb = false;
    grace = 0;
  }
  sound.tone(1750, 130, 0.21);
  return true;
}
function tension(dt: number, fast: boolean) {
  if (!anchor) return;
  rope.age += dt;
  n.subVectors(chest(), anchor);
  const dist = n.length();
  n.divideScalar(Math.max(dist, 0.001));
  // The line can go slack. Only positive extension and outward motion create tension.
  const reel = Math.min(
    Math.max(rope.length - 6, 0) / dt,
    (fast ? 13 : 3.6) * Math.min(1, rope.age * 5),
  );
  rope.length = Math.max(6, Math.min(rope.length - reel, dist + 1.3));
  const extension = dist - rope.length,
    radial = v.dot(n) + reel;
  rope.slack = Math.max(0, -extension);
  const force =
    extension > 0 ? clamp(410 * extension + 30 * radial, 0, 330) : 0;
  rope.tension += (force - rope.tension) * (1 - Math.exp(-dt * 19));
  v.addScaledVector(n, -force * dt);
  // Steering is tangential, including the upward part of the arc.
  tangent
    .copy(forward)
    .multiplyScalar(fast ? 16 : 10)
    .addScaledVector(aim, fast ? 16 : 11);
  tangent.addScaledVector(n, -tangent.dot(n));
  v.addScaledVector(tangent, dt);
  if (n.dot(forward) > 0.49 && v.y > 2 && rope.age > 0.42) release(0.14);
}
function constrain(world: R.World) {
  if (!anchor) return;
  const a = chest();
  const obstruction = ray(world, a, anchor);
  if (obstruction && obstruction.distanceTo(anchor) > 0.24) {
    if (obstruction.y <= a.y + 1 || a.distanceTo(obstruction) < 6) {
      release(0.09);
      return;
    }
    anchor = obstruction;
    rope.length = a.distanceTo(anchor);
  }
  n.subVectors(a, anchor);
  const d = n.length(),
    limit = rope.length + Math.min(1.15, 0.04 * rope.length);
  if (d > limit) {
    n.divideScalar(d);
    p.addScaledVector(n, limit - d);
    v.addScaledVector(n, -Math.max(0, v.dot(n)));
  }
}
function contact(fast: boolean) {
  let floor = 0;
  climb = false;
  for (const b of nearby(p)) {
    let dx = p.x - b.x,
      dz = p.z - b.z,
      rx = b.rx + 0.3,
      rz = b.rz + 0.3;
    if (Math.abs(dx) >= rx || Math.abs(dz) >= rz || p.y + 1.8 < b.bottom)
      continue;
    if (old.y >= b.top - 0.045) {
      floor = Math.max(floor, b.top);
      continue;
    }
    if (old.y + 1.8 <= b.bottom + 0.001 && v.y > 0) {
      p.y = b.bottom - 1.8;
      v.y = 0;
      continue;
    }
    const xHit = Math.abs(old.x - b.x) >= rx - 0.00001,
      zHit = Math.abs(old.z - b.z) >= rz - 0.00001;
    const useX = xHit !== zHit ? xHit : rx - Math.abs(dx) < rz - Math.abs(dz);
    wall.set(useX ? Math.sign(dx) || 1 : 0, 0, useX ? 0 : Math.sign(dz) || 1);
    if (useX) p.x = b.x + wall.x * rx;
    else p.z = b.z + wall.z * rz;
    const speedIntoWall = Math.max(0, -v.dot(wall));
    v.addScaledVector(wall, speedIntoWall);
    if (wallLock <= 0 && aim.dot(wall) < -0.16) {
      climb = true;
      if (anchor) release(0.15);
      v.y = Math.max(v.y, fast ? 18 : 11, Math.min(23, speedIntoWall * 0.72));
      if (p.y > b.top - 0.32) {
        p.y = b.top + 0.02;
        p.addScaledVector(wall, -0.56);
        v.y = 2.4;
        v.addScaledVector(wall, -3);
        climb = false;
      }
    } else if (speedIntoWall > 18) {
      v.addScaledVector(wall, speedIntoWall * 0.14);
      impact = Math.max(impact, 0.35);
    }
  }
  if (Math.abs(old.x) > 767) p.z = clamp(p.z, -8.45, 8.45);
  if (Math.abs(p.z) > 8.5) p.x = clamp(p.x, -767, 767);
  p.x = clamp(p.x, -1309, 1309);
  p.z = clamp(p.z, -1151, 1151);
  grounded = p.y <= floor + 0.001 && v.y <= 0;
  if (grounded) {
    if (v.y < -5) {
      impact = clamp(-v.y / 32, 0.17, 1);
      slide = impact * 0.23;
      sound.tone(130, 28, 0.12 + impact * 0.2, 0.17 + 0.26 * impact);
    }
    v.y = 0;
    p.y = floor;
    flip = 0;
  }
}
export function step(
  world: R.World,
  dt: number,
  time: number,
  first: boolean,
  blocked: boolean,
) {
  const x = stick.x + Number(down.has("right")) - Number(down.has("left"));
  const z = stick.y + Number(down.has("up")) - Number(down.has("down"));
  forward.set(Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  aim
    .set(-forward.z * x, 0, forward.x * x)
    .addScaledVector(forward, z)
    .clampLength(0, 1);
  if (energy < 1) exhausted = true;
  if (energy > 18) exhausted = false;
  const fast =
    down.has("run") && !exhausted && (!!anchor || aim.lengthSq() > 0.01);
  energy = clamp(energy + dt * (fast ? -8 : 14), 0, 100);
  dodge = Math.max(0, dodge - dt);
  flip = Math.max(0, flip - dt);
  grace = Math.max(0, grace - dt);
  impact *= Math.exp(-dt * 7);
  wallLock -= dt;
  reattach -= dt;
  slide -= dt;
  jumpBuffer -= dt;
  if (grounded) grace = 0.09;
  if (first && pressed.has("evade") && energy >= 16 && dodge <= 0) {
    energy -= 16;
    dodge = 0.42;
    tangent
      .copy(aim.lengthSq() ? aim : new V(-forward.z, 0, forward.x))
      .normalize();
    if (grounded) {
      v.copy(tangent).multiplyScalar(19);
      v.y = 3;
    } else v.addScaledVector(tangent, 11);
    sound.tone(420, 40, 0.2);
  }
  if (!down.has("web") || blocked) {
    if (anchor) release();
  } else if (!anchor && reattach <= 0 && wallLock <= 0 && !attach(world))
    reattach = 0.12;
  if (first && pressed.has("jump")) jumpBuffer = 0.115;
  if (jumpBuffer > 0) {
    if (grounded || climb || grace > 0) {
      v.y = 15;
      if (climb) {
        v.addScaledVector(wall, 13);
        wallLock = 0.32;
      }
      grounded = false;
      grace = jumpBuffer = 0;
      sound.tone(130, 410, 0.15);
    } else if (energy >= 20 && flip <= 0) {
      energy -= 20;
      flip = 0.64;
      jumpBuffer = 0;
      release(0.32);
      v.y = Math.max(7, v.y + 6);
      v.addScaledVector(forward, 6);
    }
  }
  if (anchor) tension(dt, fast);
  else if (dodge <= 0 && wallLock <= 0) {
    if (grounded) {
      const rate = 1 - Math.exp(-dt * (slide > 0 ? 2 : 14));
      v.x += ((fast ? 15 : 8) * aim.x - v.x) * rate;
      v.z += ((fast ? 15 : 8) * aim.z - v.z) * rate;
    } else v.addScaledVector(aim, dt * (fast ? 19 : 11));
  }
  v.y -= dt * gravity;
  v.multiplyScalar(Math.exp(-dt * (0.018 + 0.00125 * v.length()))).clampLength(
    0,
    68,
  );
  old.copy(p);
  p.addScaledVector(v, dt);
  constrain(world);
  contact(fast);
  if (grounded && aim.lengthSq() && time - lastStep > (fast ? 0.19 : 0.27)) {
    sound.tone(85, 43, 0.09, 0.09);
    lastStep = time;
  }
}
