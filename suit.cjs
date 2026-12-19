const T = require("three"),
  { GLTFExporter } = require("three/addons/exporters/GLTFExporter.js");
global.FileReader = class {
  readAsArrayBuffer(b) {
    b.arrayBuffer().then((a) => {
      this.result = a;
      this.onloadend();
    });
  }
};
const root = new T.Group(),
  ink = 0x162044,
  red = 0xe01342,
  night = 0x0a1027;
function joint(name, parent, x, y, z = 0) {
  let g = new T.Group();
  g.name = name;
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const materials = {};
function part(g, c, x, y, z, w, h, d, r = 0, tilt = 0) {
  const m = new T.Mesh(
    new T.SphereGeometry(1, 24, 16),
    (materials[c] ??= new T.MeshStandardMaterial({
      color: c,
      metalness: 0.23,
      roughness: 0.48,
    })),
  );
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.rotation.set(tilt, 0, r);
  g.add(m);
  return m;
}
const spine = joint("spine", root, 0, 0.94),
  head = joint("mask", spine, 0, 0.71, -0.028);
part(spine, ink, 0, 0.23, 0, 0.161, 0.32, 0.114);
part(spine, ink, 0, 0, 0, 0.178, 0.143, 0.126);
part(spine, ink, 0, 0.414, 0, 0.235, 0.205, 0.142);
part(spine, night, 0, 0.59, 0, 0.087, 0.12, 0.084);
part(head, night, 0, 0.05, 0, 0.124, 0.154, 0.132);
part(head, night, 0, -0.025, -0.026, 0.103, 0.109, 0.111);
for (let s of [-1, 1]) {
  for (let c of [red, 0xffffff]) {
    let k = c === red ? 1 : 0.78;
    const lens = part(
      head,
      c,
      s * 0.058,
      0.024,
      c === red ? -0.111 : -0.119,
      0.049 * k,
      0.076 * k,
      0.017,
      s * -0.61,
    );
    lens.rotation.order = "YXZ";
    lens.rotation.y = -s * 0.44;
    if (c !== red) lens.material.emissive.set(0xc6eaff);
  }
  part(spine, red, s * 0.166, 0.513, 0, 0.094, 0.08, 0.133, s * -0.3);
  part(spine, ink, s * 0.103, 0.436, -0.058, 0.126, 0.102, 0.097, s * 0.09);
  for (let i = 0; i < 3; i++)
    part(spine, ink, s * 0.058, 0.312 - i * 0.07, -0.069, 0.068, 0.052, 0.039);
  const arm = joint("arm" + (s + 1), spine, s * 0.237, 0.486),
    elbow = joint("elbow" + (s + 1), arm, 0, -0.325);
  part(arm, red, 0, -0.047, 0, 0.088, 0.12, 0.098);
  part(arm, ink, 0, -0.185, 0, 0.073, 0.172, 0.081);
  part(elbow, night, 0, -0.106, 0, 0.066, 0.17, 0.069);
  part(elbow, red, 0, -0.245, 0, 0.052, 0.097, 0.053);
  part(elbow, red, 0, -0.344, -0.013, 0.052, 0.081, 0.06);
  part(elbow, red, -s * 0.035, -0.332, -0.053, 0.029, 0.051, 0.028);
  const leg = joint("leg" + (s + 1), root, s * 0.099, 0.944),
    knee = joint("knee" + (s + 1), leg, 0, -0.458);
  part(leg, ink, 0, -0.19, 0, 0.103, 0.266, 0.115);
  part(leg, night, 0, -0.394, 0, 0.074, 0.119, 0.08);
  part(knee, ink, 0, -0.15, 0.014, 0.078, 0.209, 0.081);
  part(knee, night, 0, -0.308, 0, 0.055, 0.14, 0.056);
  part(knee, red, 0, -0.41, -0.054, 0.068, 0.059, 0.146);
  part(knee, night, 0, -0.384, -0.044, 0.067, 0.062, 0.12);
}
new GLTFExporter()
  .parseAsync(root, { binary: true })
  .then((b) => require("fs").writeFileSync("web/suit.glb", Buffer.from(b)));
