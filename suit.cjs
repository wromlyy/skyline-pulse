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
// Elliptical sections follow the jaw, collarbone, rib cage and taper of each limb.
function sculpt(parent, color, sections, shape) {
  const pos = [],
    uv = [],
    faces = [],
    N = 48;
  const curves = [1, 2, 3].map(
    (k) =>
      new T.SplineCurve(
        sections.map((row) => new T.Vector2(row[0], row[k] || 0)),
      ),
  );
  const rows = (sections.length - 1) * 4;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      [rx, rz, center] = curves.map((c) => c.getPoint(t)),
      y = rx.x;
    for (let j = 0; j <= N; j++) {
      const phi = 2 * Math.PI * (j / N - 0.5),
        x = rx.y * Math.sin(phi),
        z = -rz.y * Math.cos(phi);
      const depth = shape ? shape(x, y, z) : 0;
      pos.push(x, y, center.y + z + depth);
      uv.push(
        j / N,
        (y - sections[0][0]) / (sections.at(-1)[0] - sections[0][0]),
      );
      const k = i * (N + 1) + j;
      if (j && i) faces.push(k - N - 2, k - 1, k, k - N - 2, k, k - N - 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    (materials[color] ??= new T.MeshStandardMaterial({
      color,
      roughness: 0.52,
      metalness: 0.12,
    })),
  );
  parent.add(mesh);
  return mesh;
}
const bell = (v, width) => Math.exp(-(v * v) / (width * width));
sculpt(
  spine,
  ink,
  [
    [-0.13, 0, 0],
    [-0.08, 0.132, 0.112],
    [0.01, 0.177, 0.128],
    [0.105, 0.153, 0.114],
    [0.2, 0.155, 0.116],
    [0.31, 0.181, 0.124],
    [0.405, 0.22, 0.139],
    [0.492, 0.238, 0.135],
    [0.54, 0.211, 0.118],
    [0.59, 0.112, 0.087],
    [0.61, 0.072, 0.063],
    [0.625, 0, 0],
  ],
  (x, y, z) => {
    const X = Math.abs(x);
    return z < 0
      ? -(
          0.026 * bell(X - 0.09, 0.079) * bell(y - 0.438, 0.064) +
          0.011 *
            bell(X - 0.049, 0.042) *
            [0.18, 0.25, 0.317].reduce(
              (sum, row) => sum + bell(y - row, 0.033),
              0,
            )
        )
      : 0.014 * bell(X - 0.095, 0.08) * bell(y - 0.448, 0.09);
  },
);
part(spine, night, 0, 0.605, 0, 0.081, 0.134, 0.081);
sculpt(
  head,
  night,
  [
    [-0.13, 0.001, 0.001, -0.062],
    [-0.118, 0.049, 0.055, -0.057],
    [-0.086, 0.081, 0.085, -0.034],
    [-0.029, 0.102, 0.108, -0.012],
    [0.044, 0.117, 0.132],
    [0.115, 0.113, 0.124, 0.007],
    [0.166, 0.081, 0.088, 0.009],
    [0.19, 0.032, 0.035, 0.008],
    [0.193, 0.001, 0.001, 0.008],
  ],
  (x, y, z) => (z < 0 ? -0.012 * bell(x, 0.018) * bell(y + 0.027, 0.027) : 0),
);
for (let s of [-1, 1]) {
  for (let c of [red, 0xffffff]) {
    let k = c === red ? 1 : 0.78;
    const lens = part(
      head,
      c,
      s * 0.057,
      0.026,
      c === red ? -0.111 : -0.119,
      0.05 * k,
      0.084 * k,
      0.016,
      -s * 0.64,
    );
    const vertices = lens.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i),
        y = vertices.getY(i);
      vertices.setX(i, x * (1 - y * 0.37) + s * 0.14 * y * y);
    }
    lens.geometry.computeVertexNormals();
    lens.rotation.order = "YXZ";
    lens.rotation.y = -s * 0.49;
    lens.material.roughness = 0.18;
    if (c !== red) lens.material.emissive.set(0x9ab9da);
  }
  part(spine, red, s * 0.177, 0.519, 0, 0.09, 0.065, 0.112, s * -0.37);
  const arm = joint("arm" + (s + 1), spine, s * 0.237, 0.486),
    elbow = joint("elbow" + (s + 1), arm, 0, -0.325);
  sculpt(arm, ink, [
    [-0.366, 0, 0],
    [-0.323, 0.049, 0.055],
    [-0.273, 0.056, 0.061],
    [-0.19, 0.073, 0.086],
    [-0.1, 0.073, 0.079],
    [-0.03, 0.083, 0.091],
    [0.039, 0.063, 0.071],
    [0.06, 0, 0],
  ]);
  part(arm, red, 0, -0.032, 0, 0.09, 0.107, 0.097);
  sculpt(elbow, night, [
    [-0.31, 0, 0],
    [-0.265, 0.045, 0.045],
    [-0.16, 0.055, 0.057],
    [-0.079, 0.066, 0.069],
    [-0.015, 0.052, 0.055],
    [0.035, 0, 0],
  ]);
  part(elbow, red, 0, -0.252, 0, 0.051, 0.079, 0.051);
  part(elbow, red, 0, -0.344, -0.013, 0.052, 0.081, 0.06);
  part(elbow, red, -s * 0.035, -0.332, -0.053, 0.029, 0.051, 0.028);
  const leg = joint("leg" + (s + 1), root, s * 0.099, 0.944),
    knee = joint("knee" + (s + 1), leg, 0, -0.458);
  sculpt(leg, ink, [
    [-0.51, 0, 0],
    [-0.465, 0.064, 0.067],
    [-0.397, 0.071, 0.081],
    [-0.305, 0.088, 0.096, -0.006],
    [-0.19, 0.105, 0.117],
    [-0.064, 0.101, 0.113],
    [0.027, 0.086, 0.095],
    [0.083, 0, 0],
  ]);
  sculpt(knee, night, [
    [-0.428, 0, 0],
    [-0.376, 0.051, 0.055],
    [-0.307, 0.047, 0.055, 0.005],
    [-0.185, 0.068, 0.077, 0.021],
    [-0.125, 0.076, 0.081, 0.018],
    [-0.06, 0.063, 0.07],
    [-0.012, 0.066, 0.076, -0.004],
    [0.057, 0, 0],
  ]);
  part(knee, red, 0, -0.41, -0.054, 0.068, 0.059, 0.146);
  part(knee, night, 0, -0.384, -0.044, 0.067, 0.062, 0.12);
}
new GLTFExporter()
  .parseAsync(root, { binary: true })
  .then((b) => require("fs").writeFileSync("web/suit.glb", Buffer.from(b)));
