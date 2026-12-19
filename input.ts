export const el = (id: string) => document.getElementById(id)!;
export const view = el("view") as HTMLCanvasElement;
export const get = (k: string, f: any) => {
  try {
    return JSON.parse(localStorage.getItem("pulse." + k) ?? "null") ?? f;
  } catch {
    return f;
  }
};
export const save = (k: string, v: any) => {
  try {
    localStorage.setItem("pulse." + k, JSON.stringify(v));
  } catch {
    el("hint").textContent = "Хранилище недоступно";
  }
};
const names: Record<string, string> = {
  up: "Вперёд",
  left: "Влево",
  down: "Назад",
  right: "Вправо",
  jump: "Прыжок",
  run: "Ускорение",
  web: "Паутина",
  evade: "Уклонение",
  hit: "Атака",
  use: "Действие",
  pause: "Меню",
};
export const keys: Record<string, string> = get("keys", {
  up: "KeyW",
  left: "KeyA",
  down: "KeyS",
  right: "KeyD",
  jump: "Space",
  run: "ShiftLeft",
  web: "Mouse0",
  evade: "Mouse2",
  hit: "KeyF",
  use: "KeyE",
  pause: "Tab",
});
export const key = (a: string) =>
  (
    ({
      Mouse0: "ЛКМ",
      Mouse2: "ПКМ",
      Space: "Пробел",
      ShiftLeft: "Shift",
    }) as Record<string, string>
  )[keys[a]] || keys[a].replace("Key", "");
export const down = new Set<string>(),
  pressed = new Set<string>(),
  stick = { x: 0, y: 0 },
  cam = { yaw: 0, pitch: 0.22 };
export const phone = matchMedia("(pointer:coarse)").matches;
export let mobile = get("mode", phone),
  running = false;
let binding = "",
  drag = -1,
  padId = -1;
const pad = el("pad"),
  knob = pad.firstElementChild as HTMLElement;
function reset() {
  down.clear();
  pressed.clear();
  stick.x = stick.y = 0;
  drag = padId = -1;
  knob.style.transform = "";
}
function bindings() {
  el("bindings").replaceChildren();
  for (let a in names) {
    let l = document.createElement("label"),
      b = document.createElement("button");
    l.textContent = names[a];
    b.textContent = binding === a ? "…" : key(a);
    l.append(b);
    el("bindings").append(l);
    b.onclick = () => {
      binding = a;
      bindings();
    };
  }
}
export function panel(id: string) {
  running = false;
  document.exitPointerLock?.();
  reset();
  binding = "";
  el("menu").hidden = false;
  el("hud").hidden = true;
  for (let i of ["load", "choose", "main", "settings"]) el(i).hidden = i !== id;
  el("resume").hidden = !get("progress", null);
  el("start").classList.toggle("primary", el("resume").hidden);
  el(phone ? "mobile" : "pc").classList.add("primary");
  bindings();
}
export function play() {
  running = true;
  reset();
  el("menu").hidden = true;
  el("hud").hidden = false;
  el("touch").hidden = !mobile;
  el("hud").classList.toggle("mobile", mobile);
  if (!mobile) view.requestPointerLock?.()?.catch(() => {});
  sound.start();
}
for (let mode of ["pc", "mobile"])
  el(mode).onclick = () => {
    mobile = mode === "mobile";
    save("mode", mobile);
    panel("main");
  };
el("options").onclick = () => panel("settings");
el("switch").onclick = () => panel("choose");
el("back").onclick = el("pause").onclick = () => panel("main");
const full = el("full");
full.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    full.textContent = "×";
    full.title = "Браузер не поддерживает полный экран";
  }
};
document.onfullscreenchange = () => {
  full.textContent = document.fullscreenElement ? "↙" : "⛶";
};
export const quality = el("quality") as HTMLSelectElement,
  weather = el("weather") as HTMLSelectElement;
for (let s of [quality, weather]) {
  s.selectedIndex = get(s.id, 0);
  s.onchange = () => save(s.id, s.selectedIndex);
}
function action(code: string, on: boolean) {
  let a = Object.keys(keys).find((k) => keys[k] === code);
  if (binding && on) {
    if (a) keys[a] = keys[binding];
    keys[binding] = code;
    binding = "";
    save("keys", keys);
    bindings();
    return;
  }
  if (!a || !running) return;
  if (a === "pause" && on) {
    panel("main");
    return;
  }
  press(a, on);
}
function press(a: string, on: boolean) {
  if (on) {
    if (!down.has(a)) pressed.add(a);
    down.add(a);
  } else down.delete(a);
}
window.onkeydown = (e) => {
  if (running || binding) e.preventDefault();
  if (!e.repeat) action(e.code, true);
};
window.onkeyup = (e) => action(e.code, false);
window.onblur = () => {
  if (running) panel("main");
};
window.oncontextmenu = (e) => e.preventDefault();
window.addEventListener(
  "mousedown",
  (e) => {
    if (binding) {
      e.preventDefault();
      action("Mouse" + e.button, true);
    }
  },
  true,
);
view.onpointerdown = (e) => {
  if (!running) return;
  if (!mobile && e.pointerType === "mouse") {
    if (!document.pointerLockElement)
      view.requestPointerLock?.()?.catch(() => {});
    action("Mouse" + e.button, true);
  }
  if (drag < 0 && !document.pointerLockElement) {
    drag = e.pointerId;
    view.setPointerCapture(e.pointerId);
  }
};
window.addEventListener("pointerup", (e) => {
  if (e.pointerType === "mouse" && !mobile) action("Mouse" + e.button, false);
  if (e.pointerId === drag) drag = -1;
});
window.addEventListener("pointercancel", (e) => {
  if (e.pointerId === drag) drag = -1;
});
function rotate(x: number, y: number) {
  cam.yaw += x * (mobile ? 0.006 : 0.0035);
  cam.pitch = Math.max(-0.9, Math.min(1.23, cam.pitch + y * 0.004));
}
document.onmousemove = (e) => {
  if (running && document.pointerLockElement) rotate(e.movementX, e.movementY);
};
let lastX = 0,
  lastY = 0;
view.addEventListener("pointerdown", (e) => {
  if (e.pointerId === drag) {
    lastX = e.clientX;
    lastY = e.clientY;
  }
});
view.onpointermove = (e) => {
  if (running && !document.pointerLockElement && e.pointerId === drag) {
    rotate(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  }
};
pad.onpointerdown = (e) => {
  if (padId < 0) {
    padId = e.pointerId;
    pad.setPointerCapture(padId);
    joystick(e);
  }
};
function joystick(e: PointerEvent) {
  if (e.pointerId !== padId) return;
  let r = pad.getBoundingClientRect(),
    x = e.clientX - r.x - r.width / 2,
    y = e.clientY - r.y - r.height / 2,
    m = Math.max(r.width * 0.34, Math.hypot(x, y));
  stick.x = x / m;
  stick.y = -y / m;
  knob.style.transform =
    "translate(" + stick.x * 80 + "%," + -stick.y * 80 + "%)";
}
pad.onpointermove = joystick;
pad.onlostpointercapture = (e) => {
  if (padId === e.pointerId) {
    padId = -1;
    stick.x = stick.y = 0;
    knob.style.transform = "";
  }
};
document.querySelectorAll<HTMLElement>("[data-k]").forEach((b) => {
  const a = b.dataset.k!;
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    press(a, true);
  };
  b.onlostpointercapture = () => press(a, false);
});
const fx = el("fx") as HTMLInputElement,
  music = el("music") as HTMLInputElement;
for (let s of [fx, music]) {
  s.value = get(s.id, s === fx ? 63 : 35);
  s.oninput = () => save(s.id, s.value);
}
class AudioEngine {
  ctx?: AudioContext;
  wind!: GainNode;
  next = 0;
  beat = 0;
  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    if (!window.AudioContext) return;
    const c = (this.ctx = new AudioContext()),
      buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    let d = buf.getChannelData(0),
      v = 0;
    for (let i = 0; i < d.length; i++)
      d[i] = v = 0.96 * v + 0.04 * (Math.random() * 2 - 1);
    let src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    this.wind = c.createGain();
    this.wind.gain.value = 0;
    src.connect(this.wind).connect(c.destination);
    src.start();
  }
  tone(f: number, to: number, d: number, amp = 0.2, song = false) {
    let c = this.ctx;
    if (!c) return;
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime;
    o.type = song ? "sine" : "triangle";
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(
      (amp * Number((song ? music : fx).value)) / 100,
      t + 0.012,
    );
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(t + d);
  }
  update(speed: number, wet: boolean) {
    const c = this.ctx;
    if (!c) return;
    this.wind.gain.setTargetAtTime(
      running
        ? ((0.06 + speed * 0.011 + (wet ? 0.18 : 0)) * Number(fx.value)) / 100
        : 0,
      c.currentTime,
      0.13,
    );
    if (running && c.currentTime > this.next) {
      this.next = c.currentTime + 0.343;
      let b = this.beat++,
        f = [110, 82.41, 130.81, 98][(b >> 3) & 3],
        n = f * [2, 3, 4, 6, 3, 4, 8, 6][b % 8];
      if (b % 4 === 0) this.tone(f, f, 2, 0.22, true);
      this.tone(n, n * 0.997, 0.7, 0.09, true);
      if (b % 2 === 0) this.tone(96, 34, 0.17, 0.18, true);
      if (b % 21 === 5) this.tone(310, 294, 0.31, 0.035);
    }
  }
}
export const sound = new AudioEngine();
