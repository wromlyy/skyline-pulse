import * as T from "three/webgpu";
import { V, clamp } from "./city";
import { p, v, anchor, rope, impact, grounded, ray } from "./movement";
import type R from "@dimforge/rapier3d-compat";
import { cam } from "./input";

const unitY = new V(0, 1, 0);
export function silk(scene: T.Scene) {
  // A preallocated tapered strand and two finer threads twist about the main line.
  const strand = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 6),
    new T.MeshBasicMaterial({ color: 0xe2efff }),
    72,
  );
  strand.frustumCulled = false;
  strand.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(strand);
  const o = new T.Object3D(),
    d = new V(),
    a = new V(),
    b = new V(),
    across = new V(),
    normal = new V();
  return (start: T.Vector3, end: T.Vector3 | null, time: number) => {
    strand.visible = !!end;
    if (!end) return;
    d.subVectors(end, start).normalize();
    across.crossVectors(unitY, d);
    if (across.lengthSq() < 0.0001) across.set(1, 0, 0);
    across.normalize();
    normal.crossVectors(d, across);
    const sag = Math.min(2.8, Math.sqrt(rope.slack) * 1.6);
    const wave = anchor ? Math.exp(-rope.age * 12) * 0.22 : 0;
    const radius = 0.021 - clamp(rope.tension / 250, 0, 1) * 0.006;
    let j = 0;
    for (let k = 0; k < 3; k++) {
      a.copy(start);
      for (let i = 1; i <= 24; i++) {
        const t = i / 24,
          arc = 4 * t * (1 - t),
          theta = t * 27 - time * 3 + k * Math.PI;
        b.lerpVectors(start, end, t);
        b.y -= arc * sag;
        b.addScaledVector(
          across,
          arc *
            (wave * Math.sin(theta * 1.5) + sag * 0.11 * Math.cos(time * 5)),
        );
        if (k)
          b.addScaledVector(
            normal,
            Math.cos(theta) * arc * 0.036,
          ).addScaledVector(across, Math.sin(theta) * arc * 0.036);
        d.subVectors(b, a);
        const r = k ? 0.005 : radius * (1 - 0.3 * t);
        o.position.lerpVectors(a, b, 0.5);
        o.scale.set(r, d.length() + 0.005, r);
        o.quaternion.setFromUnitVectors(unitY, d.normalize());
        o.updateMatrix();
        strand.setMatrixAt(j++, o.matrix);
        a.copy(b);
      }
    }
    strand.instanceMatrix.needsUpdate = true;
  };
}
export function chase(camera: T.PerspectiveCamera, world: R.World) {
  let arm = 5,
    roll = 0,
    lag = 0,
    lead = new V();
  const look = new V(),
    dest = new V(),
    side = new V();
  return (dt: number, cinema: number) => {
    const speed = v.length(),
      yaw = cinema ? cam.yaw + cinema * 1.28 : cam.yaw,
      pitch = cinema ? 0.29 : cam.pitch;
    side.set(Math.cos(yaw), 0, Math.sin(yaw));
    const slip = side.dot(v);
    const desiredRoll =
      cinema || grounded ? 0 : clamp(-slip * 0.0027, -0.064, 0.064);
    roll += (desiredRoll - roll) * (1 - Math.exp(-dt * 7));
    lag += (clamp(v.y * 0.019, -0.48, 0.4) - lag) * (1 - Math.exp(-dt * 6));
    look.copy(p);
    look.y += 1.34 - lag - impact * 0.18;
    dest.set(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );
    const distance = cinema ? 4.1 : 5 + Math.min(2.8, speed * 0.057);
    const point = dest.clone().multiplyScalar(distance).add(look);
    point.y = Math.max(0.44, point.y);
    const hit = ray(world, look, point);
    const limit = hit
      ? Math.max(0.12, hit.distanceTo(look) - 0.18)
      : look.distanceTo(point);
    arm = Math.min(limit, arm + (limit - arm) * (1 - Math.exp(-dt * 7)));
    camera.position.copy(point).sub(look).setLength(arm).add(look);
    lead.lerp(
      dest
        .copy(v)
        .multiplyScalar(cinema ? 0 : 0.026)
        .clampLength(0, 1.22),
      1 - Math.exp(-dt * 5),
    );
    camera.lookAt(look.addScaledVector(lead, Math.min(1, arm / 4)));
    camera.rotateZ(roll);
    camera.fov +=
      (61 + Math.min(speed * 0.4, 17) - camera.fov) * (1 - Math.exp(-dt * 5));
  };
}
