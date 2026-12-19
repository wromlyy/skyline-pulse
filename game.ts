import { WebGLRenderer } from "three";
import * as T from "three/webgpu";
import { city, clamp, V } from "./city";
import {
  el,
  cam,
  phone,
  panel,
  view,
  play,
  pressed,
  running,
  sound,
  quality,
  weather,
  get,
  mobile,
  down,
} from "./input";
import { suit } from "./hero";
import {
  p,
  v,
  spawn,
  step,
  anchor,
  climb,
  dodge,
  flip,
  grounded,
  wall,
  worldInit,
  ray,
  aim,
} from "./movement";
import {
  story,
  begin,
  radar,
  attack,
  webTarget,
  focus,
  target,
  combo,
  checkpoint,
  cinema,
  foes,
  extra,
  event,
  state,
} from "./story";
async function boot() {
  const options = {
    canvas: view,
    antialias: !phone,
    powerPreference: "high-performance",
  } as const;
  const gpu = await navigator.gpu?.requestAdapter().catch(() => null);
  const renderer = gpu
    ? new T.WebGPURenderer(options)
    : new WebGLRenderer(options);
  if (renderer instanceof T.WebGPURenderer) await renderer.init();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.055, 1800);
  const gl = renderer instanceof WebGLRenderer ? renderer.getContext() : null;
  const debug = gl?.getExtension("WEBGL_debug_renderer_info");
  const software = !!(
    debug &&
    gl &&
    /llvmpipe|SwiftShader|Software Rasterizer/i.test(
      gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
    )
  );
  let auto = software ? 1 : phone ? 2 : 4,
    q = 0,
    scale = 1;
  function resize() {
    q = quality.selectedIndex || auto;
    scale = Math.min(devicePixelRatio, [1, 0.77, 1, 1.35, 1, 1.55, 2][q]);
    const budget = [0, 680000, 1100000, 1750000, 2200000, 3500000, 6000000][q];
    scale = Math.min(scale, Math.sqrt(budget / (innerWidth * innerHeight)));
    renderer.setPixelRatio(scale);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.shadowMap.enabled = q >= 3;
    renderer.shadowMap.type = T.PCFShadowMap;
  }
  window.onresize = resize;
  quality.addEventListener("change", resize);
  resize();
  const [world, hero] = await Promise.all([worldInit(), suit()]);
  const update = await city(scene, world);
  const body = new T.Group(),
    pivot = new T.Group();
  body.add(pivot);
  pivot.add(hero.model);
  pivot.position.y = 0.96;
  hero.model.position.y = -0.96;
  scene.add(body);
  const rim = new T.PointLight(0x45dfff, 19, 8),
    red = new T.PointLight(0xff103e, 23, 9);
  scene.add(rim, red);
  const strand = new T.Mesh(
    new T.CylinderGeometry(0.015, 0.024, 1, 7),
    new T.MeshBasicMaterial({ color: 0xe0fbff }),
  );
  scene.add(strand);
  const beacon = new T.Mesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ color: 0x3cfeff, wireframe: true }),
    ),
    ring = new T.Mesh(
      new T.TorusGeometry(4, 0.095, 6, 60),
      new T.MeshBasicMaterial({ color: 0x56ffff }),
    );
  ring.rotation.x = Math.PI / 2;
  scene.add(beacon, ring);
  const sites = [...extra, event].map((_, i) => {
    const mark = new T.Mesh(
      new T.OctahedronGeometry(0.78),
      new T.MeshBasicMaterial({
        color: i === extra.length ? 0xff2854 : 0xffcb40,
      }),
    );
    scene.add(mark);
    return mark;
  });
  let time = 0,
    prev = performance.now(),
    lastSave = 0,
    frames = 0,
    sample = prev,
    started = false,
    facing = 0;
  el("start").onclick = () => {
    if (
      get("progress", null) &&
      !confirm("Начать заново? Текущее сохранение будет заменено.")
    )
      return;
    begin(false);
    started = true;
    time = lastSave = 0;
    facing = 0;
    play();
  };
  el("resume").onclick = () => {
    if (!started) begin(true);
    started = true;
    play();
  };
  panel(get("mode", null) === null ? "choose" : "main");
  const up = new V(0, 1, 0);
  function frame() {
    let now = performance.now(),
      dt = clamp((now - prev) * 0.001, 0.001, 0.088);
    prev = now;
    if (++frames >= 25 || now - sample > 4000) {
      const fps = (frames * 1000) / (now - sample);
      if (!quality.selectedIndex && phone && !software && frames >= 3) {
        let next = clamp(auto + (fps < 25 ? -1 : fps > 53 ? 1 : 0), 1, 3);
        if (auto !== next) {
          auto = next;
          resize();
        }
      }
      frames = 0;
      sample = now;
    }
    if (running) {
      time += dt;
      if (!cinema) {
        const count = Math.ceil(dt * 100);
        for (let i = 0; i < count; i++)
          step(
            world,
            dt / count,
            time,
            i === 0,
            !!foes.length && foes.some((f) => f.g.position.distanceTo(p) < 21),
          );
      }
      story(scene, dt, time);
      pressed.clear();
      if (time - lastSave > 4) {
        checkpoint();
        lastSave = time;
      }
      let dir =
        focus && attack
          ? focus.clone().sub(p)
          : climb
            ? wall.clone().negate()
            : anchor
              ? v
              : aim.lengthSq() > 0.04
                ? aim
                : v;
      if (Math.hypot(dir.x, dir.z) > 0.12) {
        let angle = Math.atan2(-dir.x, -dir.z) - facing;
        facing +=
          Math.atan2(Math.sin(angle), Math.cos(angle)) *
          (1 - Math.exp(-dt * 14));
      }
      body.position.copy(p);
      body.rotation.y = facing;
      pivot.rotation.x = flip > 0 ? -(1 - flip / 0.64) * Math.PI * 2 : 0;
      hero.pose(
        dt,
        time,
        v.length(),
        !grounded,
        !!anchor,
        climb,
        attack / 0.32,
        Math.sin((dodge / 0.42) * Math.PI),
        flip,
        combo,
        false,
      );
      const look = p.clone();
      look.y += 1.31;
      const yaw = cinema ? cam.yaw + cinema * 1.28 : cam.yaw,
        pitch = cinema ? 0.29 : cam.pitch,
        dist = cinema ? 4.1 : 5 + Math.min(3, v.length() * 0.067);
      const dest = new V(
        -Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      )
        .multiplyScalar(dist)
        .add(look);
      dest.y = Math.max(0.45, dest.y);
      let hit = ray(world, look, dest);
      if (hit) dest.copy(hit).lerp(look, 0.08);
      camera.position.copy(dest);
      camera.lookAt(look);
      camera.fov +=
        (62 + Math.min(v.length() * 0.45, 19) - camera.fov) * dt * 5;
    } else {
      const portrait = camera.aspect < 0.8;
      body.position.copy(spawn);
      body.rotation.y = 0.53;
      pivot.rotation.x = 0;
      hero.pose(dt, now * 0.001, 0, false, false, false, 0, 0, 0, 0, true);
      let eye = spawn
        .clone()
        .add(
          new V(
            -0.42,
            1.31 + Math.sin(now * 0.0005) * 0.043,
            -(portrait ? 2.22 : 1.86),
          ),
        );
      camera.position.copy(eye);
      camera.lookAt(
        spawn
          .clone()
          .add(
            new V(
              portrait ? 0.03 : camera.aspect * 0.297,
              portrait ? 0.93 : 1.37,
              0,
            ),
          ),
      );
      camera.fov = portrait ? 49 : 38;
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    rim.position.copy(body.position).add(new V(1.5, 2.7, 0.7));
    red.position.copy(body.position).add(new V(-1.6, 1.7, -1.2));
    const end = webTarget || anchor;
    strand.visible = !!end && running;
    if (end) {
      let start = hero.wrist(),
        dir = end.clone().sub(start);
      strand.position.lerpVectors(start, end, 0.5);
      strand.scale.y = dir.length();
      strand.quaternion.setFromUnitVectors(up, dir.normalize());
    }
    beacon.visible = ring.visible = running && !foes.length;
    beacon.position.copy(target);
    beacon.position.y = 2.4 + 0.35 * Math.sin(time * 3);
    beacon.rotation.y = time;
    ring.position.copy(target);
    ring.position.y = 0.12;
    sites.forEach((m, i) => {
      m.visible =
        running &&
        !foes.length &&
        !state.side.includes(i) &&
        (i < extra.length || event.distanceTo(target) > 1);
      m.position.copy(extra[i] || event);
      m.position.y = 2.55 + Math.sin(time * 4) * 0.31;
      m.rotation.y = time;
    });
    const wet = update(
      body.position,
      camera.position,
      running ? time : 0,
      dt,
      weather.selectedIndex,
      q,
    );
    sound.update(v.length(), wet);
    if (running) radar(cam.yaw, camera);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);
}
boot().catch((e) => {
  console.error(e);
  el("load").textContent = "Не удалось запустить игру. " + e.message;
});
