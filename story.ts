import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three/webgpu";
import { V, cube, clamp } from "./city";
import { el, save, get, pressed, down, mobile, key, sound } from "./input";
import {
  p,
  v,
  dodge,
  grounded,
  reset,
  spawn,
  energy,
  climb,
  anchor,
} from "./movement";
const chapters: [string, number, number, string, string, number][] = [
  [
    "Тишина в эфире",
    0,
    0,
    "Проверь узел связи",
    "Лия — Майлз, все станции повторяют один сигнал. Слышишь этот стук?",
    0,
  ],
  [
    "Чужая частота",
    0,
    -192,
    "Защити ретранслятор",
    "Майлз — Это азбука Морзе. Кто-то заперт в диспетчерской!",
    3,
  ],
  [
    "Отголоски",
    -256,
    -320,
    "Забери запись из парка",
    "Лия — В записи слышен поезд. Северная ветка закрыта уже год.",
    0,
  ],
  [
    "Смотритель",
    -448,
    -64,
    "Останови Смотрителя",
    "Смотритель — Не трогай передатчик! Без него нас никто не услышит.",
    4,
  ],
  [
    "Минута до нуля",
    -128,
    256,
    "Отключи глушитель",
    "Лия — Они направили ток из больниц на мост. У нас ещё есть время.",
    5,
  ],
  [
    "Код доступа",
    256,
    448,
    "Запусти резервное питание",
    "Майлз — Питание вернулось. Вижу источник помех на восточном мосту.",
    0,
  ],
  [
    "Последний импульс",
    896,
    0,
    "Победи Резонанса",
    "Резонанс — Я дал этому городу голос. Ты снова хочешь тишины?",
    6,
  ],
  [
    "На связи",
    128,
    64,
    "Верни городу связь",
    "Лия — Слышишь? По радио снова музыка. Спасибо, Майлз.",
    0,
  ],
];
export const extra = [
  new V(128, 0, -128),
  new V(-192, 0, 192),
  new V(384, 0, -448),
];
const fresh = () => ({
  stage: 0,
  xp: 0,
  side: [] as number[],
  events: 0,
  pos: spawn.toArray(),
});
export let state = fresh(),
  hp = 100,
  attack = 0,
  combo = 0,
  cinema = 0,
  target = new V(),
  webTarget: typeof p | null = null,
  focus: typeof p | null = null;
export const event = new V();
let timer = 0,
  line = "",
  cool = 0,
  chain = 0,
  inv = 0,
  bind = 0,
  counter = 0,
  combat = "",
  heal = 0,
  passed = 0;
export const level = () => 1 + Math.floor(state.xp / 120);
type Foe = {
  g: T.Group;
  hp: number;
  max: number;
  boss: boolean;
  gun: T.Mesh;
  delay: number;
  stun: number;
  flash: number;
  bar: T.Mesh;
  arm: T.Group;
  legs: T.Group[];
  mat: T.MeshStandardMaterial;
};
export const foes: Foe[] = [];
function say(text: string, t = 3.3) {
  line = text;
  timer = t;
}
export function checkpoint() {
  if (grounded && !foes.length) state.pos = p.toArray();
  save("progress", state);
}
function incident() {
  event.set(
    (Math.floor(Math.random() * 13) - 6) * 64,
    0,
    (Math.floor(Math.random() * 17) - 8) * 64,
  );
  if (event.distanceTo(target) < 65) event.x += 192;
}
function objective() {
  const c = chapters[state.stage];
  target.set(c ? c[1] : event.x, 0, c ? c[2] : event.z);
}
function remove(f: Foe) {
  f.g.removeFromParent();
  f.g.traverse((m) => {
    if (m instanceof T.Mesh) m.material.dispose();
  });
  foes.splice(foes.indexOf(f), 1);
}
export function begin(resume: boolean) {
  foes.slice().forEach(remove);
  state = resume ? get("progress", fresh()) : fresh();
  hp = 100;
  combat = "";
  timer = attack = cinema = passed = chain = inv = bind = counter = cool = 0;
  webTarget = focus = null;
  reset(new V().fromArray(state.pos));
  incident();
  objective();
  checkpoint();
  say(
    state.stage === 0
      ? "Лия — Майлз, на углу под тобой погасла целая улица. Проверь сигнал."
      : "Лия — Ты снова в эфире.",
    4,
  );
}
const armor = new RoundedBoxGeometry(1, 1, 1, 2, 0.22);
function suitPiece(
  parent: T.Object3D,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const m = cube(parent, color, x, y, z, w, h, d);
  m.geometry = armor;
  m.castShadow = true;
  return m;
}
function gang(scene: T.Scene, count: number, boss: boolean, center: typeof p) {
  for (let i = 0; i < count; i++) {
    let big = boss && i === 0,
      g = new T.Group(),
      a = (i / count) * Math.PI * 2;
    g.position.copy(center).add(new V(Math.cos(a) * 5, 0, Math.sin(a) * 5));
    if (big) g.scale.setScalar(1.42);
    scene.add(g);
    let coat = big ? 0xb61655 : i % 2 ? 0x4f3566 : 0x263356;
    let body = suitPiece(g, coat, 0, 1.17, 0, 0.62, 0.77, 0.38);
    body.castShadow = true;
    suitPiece(g, 0x18142b, 0, 1.75, 0, 0.4, 0.43, 0.42);
    suitPiece(
      g,
      0xff365a,
      0,
      1.77,
      0.213,
      0.36,
      0.078,
      0.04,
    ).material.emissive.set(0xff1938);
    let arm = new T.Group(),
      legs: T.Group[] = [];
    arm.position.set(0.392, 1.43, 0);
    g.add(arm);
    suitPiece(arm, coat, 0, -0.29, 0, 0.18, 0.74, 0.24);
    suitPiece(g, coat, -0.39, 1.15, 0, 0.19, 0.7, 0.27);
    for (let s of [-1, 1]) {
      let l = new T.Group();
      g.add(l);
      l.position.set(s * 0.171, 0.84, 0);
      suitPiece(l, 0x171931, 0, -0.42, 0, 0.23, 0.84, 0.29);
      legs.push(l);
    }
    suitPiece(g, 0x181526, 0, 0.87, 0, 0.62, 0.14, 0.42);
    suitPiece(g, 0x1d1b33, 0, 1.29, 0.156, 0.47, 0.41, 0.17);
    suitPiece(g, big ? 0xff2c4c : 0xffb357, 0, 1.34, 0.25, 0.21, 0.044, 0.03);
    for (let i of [-1, 1])
      suitPiece(g, coat, 0.32 * i, 1.48, 0, 0.29, 0.23, 0.44);
    let gun = cube(arm, 0xffad4e, 0, -0.74, 0.04, 0.125, 0.47, 0.18);
    gun.visible = i % 3 === 1;
    const bar = cube(g, 0xff1142, 0, 2.22, 0, 0.9, 0.065, 0.1),
      max = big ? 210 : gun.visible ? 39 : 57;
    foes.push({
      g,
      hp: max,
      max,
      gun,
      boss: big,
      delay: 1 + i * 0.4,
      stun: 0,
      flash: 0,
      bar,
      arm,
      legs,
      mat: body.material,
    });
  }
}
function reward(xp: number) {
  let last = level();
  state.xp += xp;
  hp = 100;
  say(
    "+" +
      xp +
      " опыта" +
      (level() > last ? "  /  Уровень " + level() + " • Урон повышен" : ""),
    2.4,
  );
  checkpoint();
  sound.tone(392, 784, 0.53);
}
function finish() {
  if (combat === "event") {
    state.events++;
    incident();
    reward(55);
  } else {
    state.stage++;
    reward(90);
    if (state.stage === chapters.length)
      say(
        "Связь восстановлена. Город снова звучит. Свободный патруль открыт.",
        6,
      );
  }
  combat = "";
  objective();
}
export function story(scene: T.Scene, dt: number, time: number) {
  timer -= dt;
  attack = Math.max(0, attack - dt);
  cool -= dt;
  chain -= dt;
  inv -= dt;
  counter -= dt;
  heal -= dt;
  bind -= dt;
  cinema = Math.max(0, cinema - dt);
  passed += dt;
  if (bind <= 0) webTarget = null;
  if (heal <= 0) hp = Math.min(100, hp + dt * 5);
  if (chain <= 0) {
    combo = 0;
    focus = null;
  }
  const c = chapters[state.stage],
    distance = p.distanceTo(target),
    action = pressed.has("use"),
    use = mobile ? "Дело" : key("use");
  let hint = "";
  if (!combat && cinema <= 0) {
    if (c && distance < 7) {
      hint = use + "  •  " + c[3];
      if (action) {
        say(c[4], 4.5);
        cinema = 2.3;
        combat = "main";
        if (c[5])
          gang(scene, c[5], state.stage === 3 || state.stage === 6, target);
      }
    } else if (p.distanceTo(event) < 10) {
      hint = use + "  •  Остановить ограбление";
      if (action) {
        combat = "event";
        gang(scene, 3, false, event);
        say("Лия — Останови грабителей, пока они не скрылись.");
      }
    } else
      extra.forEach((s, i) => {
        if (!state.side.includes(i) && p.distanceTo(s) < 7) {
          hint = use + "  •  Починить аварийный маяк";
          if (action) {
            state.side.push(i);
            reward(45);
          }
        }
      });
  }
  if (combat && cinema <= 0) {
    if (!foes.length) {
      finish();
    } else {
      foes.sort(
        (a, b) =>
          a.g.position.distanceToSquared(p) - b.g.position.distanceToSquared(p),
      );
      const f = foes[0],
        range = f.g.position.distanceTo(p);
      if (range > 100) {
        foes.slice().forEach(remove);
        combat = "";
        say("Слишком далеко. Вернись к месту задания.");
      } else {
        if (pressed.has("web") && range < 21) {
          f.stun = 2.1;
          f.gun.visible = false;
          webTarget = f.g.position.clone();
          webTarget.y += 1.3;
          bind = 0.42;
          sound.tone(1420, 85, 0.17);
        }
        if ((pressed.has("hit") || down.has("hit")) && cool <= 0) {
          combo = (combo % 4) + 1;
          attack = 0.32;
          cool = 0.335;
          chain = 1.22;
          sound.tone(230, 69, 0.14);
          if (range < (grounded ? 4.4 : 8)) {
            focus = f.g.position.clone();
            let dir = focus.clone().sub(p);
            dir.y = 0;
            dir.normalize();
            if (range > 1.6) p.addScaledVector(dir, Math.min(2, range - 1.46));
            if (!grounded) v.y = -12;
            f.hp -=
              13 +
              combo * 3 +
              Math.min(level() * 2, 30) +
              (grounded ? 0 : 13) +
              (counter > 0 ? 26 : 0);
            f.flash = 0.22;
            f.stun = Math.max(f.stun, f.boss ? 0.17 : 0.48);
            f.g.position.addScaledVector(dir, combo === 4 ? 1.84 : 0.31);
            sound.tone(114, 26, 0.24, 0.55);
            counter = 0;
            if (f.hp <= 0) remove(f);
          }
        }
        for (let e of foes) {
          const d = p.clone().sub(e.g.position);
          d.y = 0;
          let r = d.length(),
            reach = e.gun.visible ? 14 : e.boss ? 2.8 : 1.9;
          e.stun -= dt;
          e.flash -= dt;
          e.g.lookAt(p.x, 0, p.z);
          e.g.rotation.x = e.flash > 0 ? -0.32 : 0;
          e.bar.scale.x = Math.max(0, e.hp / e.max);
          e.mat.emissive.set(
            e.flash > 0
              ? 0xff3045
              : e.stun > 0
                ? 0x217ca4
                : e.delay < 0.42
                  ? 0xdf4411
                  : 0,
          );
          if (e.stun > 0) continue;
          e.arm.rotation.x = e.gun.visible
            ? -1.55
            : e.delay < 0.4
              ? -1.7
              : -0.3;
          e.legs[0].rotation.x = r > reach ? 0.55 * Math.sin(time * 11) : 0;
          e.legs[1].rotation.x = -e.legs[0].rotation.x;
          if (r > reach)
            e.g.position.addScaledVector(
              d.normalize(),
              dt * (e.boss ? 3.9 : 2.85),
            );
          else if ((e.delay -= dt) <= 0) {
            e.delay = e.boss ? 1.25 : 1.85;
            if (dodge > 0) {
              counter = 0.87;
              say("Контратака!", 0.78);
            } else if (p.y < 2.9 && inv <= 0) {
              hp -= e.boss ? 23 : e.gun.visible ? 9 : 13;
              inv = 0.63;
              heal = 6;
              sound.tone(178, 30, 0.33);
              v.addScaledVector(d.normalize(), 6);
            }
          }
        }
        if (!foes.length) finish();
        if (hp <= 0) {
          foes.slice().forEach(remove);
          reset(new V().fromArray(state.pos));
          combat = "";
          hp = 100;
          say("Вторая попытка. Уклоняйся, когда враг вспыхивает красным.");
        }
      }
    }
  }
  if (!hint && climb)
    hint = mobile
      ? "↑ • оттолкнуться от стены"
      : key("jump") + " • оттолкнуться от стены";
  if (!hint && foes.length)
    hint = mobile
      ? "Сеть • связать    Уход + Удар • контратака"
      : key("web") +
        " связать   /   " +
        key("evade") +
        " уклонение   /   " +
        key("hit") +
        " удар";
  if (!hint && passed < 26 && !anchor && !climb)
    hint = mobile
      ? "Удерживай «Сеть» для полёта"
      : key("web") +
        " удерживать — полёт   /   " +
        key("jump") +
        " прыжок   /   " +
        key("pause") +
        " меню";
  const now = chapters[state.stage];
  el("task").innerHTML =
    "<small>" +
    (now ? "0" + (state.stage + 1) + "   /   " + now[0] : "СВОБОДНЫЙ ПАТРУЛЬ") +
    "</small>" +
    (foes.length
      ? "Противники • " + foes.length
      : now
        ? now[3]
        : "Останови ограбление");
  el("hint").textContent = timer > 0 ? "" : hint;
  el("dialog").textContent = timer > 0 ? line : "";
  el("level").textContent =
    "УР. " +
    level() +
    "    /    " +
    state.xp +
    " XP     •     " +
    Math.round(v.length() * 3.6) +
    " км/ч";
  el("health").style.width = hp + "%";
  el("energy").style.width = energy + "%";
}
export function radar(yaw: number, camera: T.Camera) {
  const map = el("map") as HTMLCanvasElement,
    g = map.getContext("2d")!;
  g.clearRect(0, 0, 300, 300);
  g.save();
  g.translate(150, 150);
  g.rotate(-yaw);
  g.scale(0.63, 0.63);
  g.translate(-p.x, -p.z);
  g.fillStyle = "#908db965";
  for (let x = -4; x <= 4; x++)
    for (let z = -4; z <= 4; z++)
      g.fillRect(
        (Math.floor(p.x / 64) + x) * 64 + 9,
        (Math.floor(p.z / 64) + z) * 64 + 9,
        46,
        46,
      );
  function dot(pos: typeof p, color: string, size = 10) {
    let d = pos.clone().sub(p);
    d.y = 0;
    d.clampLength(0, 211);
    g.fillStyle = color;
    g.beginPath();
    g.arc(p.x + d.x, p.z + d.z, size, 0, 7);
    g.fill();
  }
  extra.forEach((s, i) => {
    if (!state.side.includes(i)) dot(s, "#ffd562");
  });
  dot(event, "#ff2a58");
  foes.forEach((f) => dot(f.g.position, "red", 5));
  dot(target, "cyan", 13);
  g.restore();
  g.fillStyle = "white";
  g.beginPath();
  g.moveTo(150, 133);
  g.lineTo(162, 162);
  g.lineTo(150, 157);
  g.lineTo(138, 162);
  g.fill();
  let n = target.clone();
  n.y += 2;
  n.project(camera);
  let marker = el("marker");
  marker.hidden = !!foes.length || p.distanceTo(target) < 6;
  marker.style.left =
    50 + clamp(n.z > 1 ? (n.x > 0 ? -1 : 1) : n.x, -0.88, 0.88) * 50 + "%";
  marker.style.top = 50 - clamp(n.z > 1 ? 0 : n.y, -0.57, 0.48) * 50 + "%";
  marker.textContent = Math.round(p.distanceTo(target)) + " м";
}
