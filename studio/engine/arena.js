import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { L, clamp } from "./sim.mjs";
let seed = 31;
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
export function texture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d"), w, h);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const solid = new T.MeshPhongMaterial({
  vertexColors: true,
  specular: 0x48535d,
  shininess: 36,
  side: T.DoubleSide,
});
const matte = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
// Collapse rigid parts in local space; preserve the intervening bones & printed number plates.
export function batch(parent, material = solid) {
  const parts = [];
  for (let m of [...parent.children]) {
    if (!m.isMesh || m.material.map || m.material.transparent) continue;
    m.updateMatrix();
    const g = m.geometry.clone();
    if (!g.index)
      g.setIndex(
        Array.from({ length: g.attributes.position.count }, (_, i) => i),
      );
    g.applyMatrix4(m.matrix);
    g.deleteAttribute("uv");
    let a = new Float32Array(g.attributes.position.count * 3);
    for (let j = 0; j < a.length; j += 3) m.material.color.toArray(a, j);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    parts.push(g);
    parent.remove(m);
  }
  if (parts.length) parent.add(new T.Mesh(mergeGeometries(parts), material));
}
// Keep the original transform nodes for IK. Copy only direct, childless
// meshes so the cuffs still inherit the forearm transform exactly once.
function instanceLimbs(rider) {
  const groups = new Map();
  for (const m of rider.children) {
    if (
      !m.isMesh ||
      m.children.length ||
      m.material.map ||
      m.material.transparent
    )
      continue;
    if (!groups.has(m.geometry)) groups.set(m.geometry, []);
    groups.get(m.geometry).push(m);
  }
  const batches = [];
  for (const [geo, nodes] of groups) {
    if (nodes.length < 2) continue;
    const mesh = new T.InstancedMesh(
      geo,
      new T.MeshPhongMaterial({ shininess: 16 }),
      nodes.length,
    );
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Transforms change every frame. The whole rider fits inside this fixed sphere.
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.65);
    rider.add(mesh);
    nodes.forEach((m, i) => {
      mesh.setColorAt(i, m.material.color);
      rider.remove(m);
    });
    batches.push({ mesh, nodes });
  }
  return () => {
    for (const { mesh, nodes } of batches) {
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].updateMatrix();
        mesh.setMatrixAt(i, nodes[i].matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
export function prepare(model) {
  model.updateLimbs = instanceLimbs(model.rider);
  for (let o of [
    model.g,
    model.motor,
    model.rig.wheel,
    model.rig.lever,
    model.rig.upper,
    model.rig.helmet,
  ])
    batch(o);
  model.g.scale.set(0.705, 0.81, 0.814);
  // Distant craft retain hull, cowl, rider silhouette, number colours and spray.
  let far = new T.Group();
  model.g.add(far);
  let col = [0xf9ffff, 0x111924, 0xfa313d, 0x1373fc, 0xffcb21, 0x14cc77][
    model.i
  ];
  function piece(color, x, y, a, b, c) {
    let m = new T.Mesh(
      new T.SphereGeometry(1, 9, 6),
      new T.MeshBasicMaterial({ color }),
    );
    m.position.set(x, y, 0);
    m.scale.set(a, b, c);
    far.add(m);
  }
  piece(0xe5ecf9, 0, 0.27, 2.18, 0.23, 0.86);
  piece(col, 0, 0.44, 1.94, 0.14, 0.75);
  piece(0x21344a, -2, 0.78, 0.35, 0.43, 0.34);
  piece(col, -0.32, 0.86, 0.58, 0.44, 0.37);
  piece(col, 0.31, 1.18, 0.29, 0.28, 0.28);
  batch(far);
  model.detail = [...model.g.children].filter((m) => m !== far);
  model.far = far;
}
const palette = [
  "#ffffff",
  "#142139",
  "#ff303c",
  "#0575f8",
  "#ffcf23",
  "#15c881",
];
export function arena(scene, night) {
  seed = 581;
  const root = new T.Group(),
    staticSet = new T.Group();
  root.add(staticSet);
  scene.add(root);
  const navy = 0x132a46,
    glass = 0x36647b,
    silver = 0xb8cbd0,
    white = 0xf7f7f0,
    blue = 0x0954b5;
  const cube = new T.BoxGeometry(),
    mats = new Map();
  function obj(geo, c, x, y, z) {
    if (!mats.has(c)) mats.set(c, new T.MeshBasicMaterial({ color: c }));
    let m = new T.Mesh(geo, mats.get(c));
    m.position.set(x, y, z);
    staticSet.add(m);
    return m;
  }
  function box(x, y, z, w, h, d, c) {
    let o = obj(cube, c, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function beam(a, b, w, c) {
    let A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      o = box(...A.clone().lerp(B, 0.5).toArray(), w, w, A.distanceTo(B), c);
    o.lookAt(B);
    return o;
  }
  function sign(tex, x, y, z, w, h, angle = 0, rep = 1) {
    tex.wrapS = T.RepeatWrapping;
    tex.repeat.x = rep;
    tex.anisotropy = 4;
    let m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: tex,
        side: T.DoubleSide,
        color: night ? 0xc9dfff : 0xffffff,
      }),
    );
    m.position.set(x, y, z);
    m.rotation.y = angle;
    root.add(m);
    return m;
  }
  function board(label, bg = "#073168", fg = "#ffffff", stripe = true) {
    return texture(1024, 128, (c, w, h) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      if (stripe) {
        c.fillStyle = "#07cdee";
        for (let i = 0; i < 3; i++) c.fillRect(i * 26, 0, 15, h);
      }
      c.fillStyle = fg;
      c.textAlign = "center";
      c.font = "italic 900 88px Arial,sans-serif";
      c.fillText(label, 534, 96, 925);
    });
  }
  // Layered shoreline, city blocks and a cable-stayed bridge.
  for (let d = 0; d < 3; d++) {
    let geo = new T.BufferGeometry(),
      verts = [];
    function point(i) {
      let a = (i * Math.PI) / 80,
        r = 362 + d * 106;
      let h =
        17 +
        d * 14 +
        15 * Math.sin(7 * a + d) +
        10 * Math.cos(11 * a - d) +
        4 * Math.sin(27 * a) +
        3 * Math.sin(57 * a);
      return [r * Math.cos(a), h, r * Math.sin(a)];
    }
    for (let i = 0; i < 160; i++) {
      let a = point(i),
        b = point(i + 1),
        v = [a[0], -4, a[2]],
        u = [b[0], -4, b[2]];
      verts.push(...v, ...a, ...b, ...v, ...b, ...u);
    }
    geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    obj(geo, [0x436b76, 0x537990, 0x738ea2][d], 0, 0, 0);
  }
  for (let i = 0; i < 112; i++) {
    let a = i * 0.056,
      r = 270 + random() * 72,
      h = 5 + random() ** 3 * 40;
    let x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    box(
      x,
      h / 2,
      z,
      8 + random() * 16,
      h,
      12,
      [0x8a9bab, 0x77879d, 0x536b7b, 0xd9dcd9][i % 4],
    );
    for (let j = 4; j < h; j += 5.8) box(x, j, z, 10, 0.88, 12.15, glass);
  }
  box(256, 14, 0, 7, 1.2, 390, silver);
  for (let z of [-69, 69]) {
    for (let k of [-1, 1]) beam([252, 0, z + k * 8], [252, 48, z], 1.6, white);
    for (let j = -11; j <= 11; j++)
      if (j)
        beam(
          [252, 48 - Math.abs(j) * 1.45, z],
          [252, 14, z + j * 5.6],
          0.21,
          white,
        );
  }
  // Quay and rub rails
  for (let side of [-1, 1]) {
    box(0, 1, side * 64, 422, 2.4, 8, 0x687887);
    box(0, 2.2, side * 61, 422, 0.28, 2.5, white);
    box(side * 211, 1, 0, 8, 2.6, 133, 0x536e7f);
    for (let j = -204; j <= 204; j += 6) {
      box(j, 0.54, side * 59.6, 5.83, 0.81, 0.95, navy);
      box(j, 1, side * 59.6, 5.8, 0.12, 0.99, silver);
    }
    sign(
      board("MAMO  BOAT    /    MINATO  BAY"),
      0,
      1.62,
      side * 59.4,
      406,
      1.16,
      side > 0 ? Math.PI : 0,
      33,
    );
    sign(
      board("MINATO     RACEWAY", "#f4f5ec", "#074099"),
      side * 206.8,
      1.65,
      0,
      118,
      1.34,
      (-side * Math.PI) / 2,
      9,
    );
  }
  // Cantilevered grandstand: raked crowd texture, skyboxes, ribs, roof and terraces.
  const crowd = texture(1536, 384, (c, w, h) => {
    c.fillStyle = "#12304d";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 96; j++) {
        let x = j * 16,
          y = i * 32;
        c.fillStyle = ["#3d68a3", "#5e9abf", "#6294ab"][j % 3];
        c.fillRect(x, y + 11, 15, 22);
        if (random() < 0.21) continue;
        c.fillStyle = ["#bc8566", "#f4c999", "#222736"][j % 3];
        c.fillRect(x + 5, y + 3, 8, 9);
        c.fillStyle =
          random() > 0.55 ? "#e4eeff" : palette[Math.floor(random() * 6)];
        c.fillRect(x + 1, y + 12, 14, 15);
        c.fillStyle = "#303a53";
        c.fillRect(x + 2, y + 27, 12, 4);
      }
  });
  for (let k = -3; k <= 3; k++) {
    let x = k * 42;
    box(x, 6, 78, 42, 12, 22, navy);
    box(x, 16, 80, 41.8, 8, 17, glass);
    let seats = sign(crowd, x, 7.6, 67.7, 40, 13.4, Math.PI);
    seats.rotation.order = "YXZ";
    seats.rotation.x = -0.78;
    for (let j = 0; j < 12; j++) {
      box(x + 20.4, 3 + j * 0.8, 63 + j * 0.79, 1.5, 0.8, 0.9, silver);
    }
    for (let y of [12.6, 16.4, 20.6]) {
      box(x, y, 72, 42.1, 0.38, 4, white);
      box(x, y - 0.38, 70.4, 42, 0.17, 0.2, blue);
    }
    for (let j = -20; j <= 20; j += 3.5) {
      box(x + j, 16.5, 71.36, 0.18, 7.6, 0.26, silver);
      if (random() > 0.48) box(x + j + 1.4, 16.7, 71.44, 2.6, 6, 0.1, 0x6e9fab);
    }
    box(x, 22, 73, 41.97, 0.75, 30, white).rotation.x = -0.092;
    box(x, 20.7, 58.2, 42, 0.98, 0.61, blue);
    for (let j of [-20, 0, 20]) {
      beam([x + j, 20.8, 59], [x + j, 24.9, 76], 0.44, silver);
      beam([x + j, 24.9, 76], [x + j, 18, 82], 0.51, white);
      beam([x + j, 20.35, 60], [x + j, 13.3, 71], 0.34, silver);
    }
    sign(
      board(
        k % 2 ? "MAMO   BOAT" : "MINATO   RACEWAY",
        k % 2 ? "#005ace" : "#0e2035",
      ),
      x,
      12.47,
      69.4,
      41.7,
      1.75,
      Math.PI,
    );
  }
  sign(board("M A M O     B O A T", "#08254a"), 0, 24.8, 63, 71, 5.5, Math.PI);
  // Six adjacent pit bays on the back straight
  for (let i = 0; i < 6; i++) {
    let x = -150 + i * 13;
    box(x, 5, -74, 13, 10, 23, glass);
    box(x, 5, -62.4, 11, 6, 0.5, navy);
    box(x, 10, -68, 13.1, 0.8, 24, white);
    box(x, 8.5, -60, 12.9, 1.5, 0.52, Number("0x" + palette[i].slice(1)));
    box(x, 0.51, -57, 11.4, 0.91, 7, silver);
    sign(
      board(
        "PIT     0" + (i + 1),
        palette[i],
        i === 0 || i === 4 ? "#061931" : "white",
        false,
      ),
      x,
      8.5,
      -59.69,
      11,
      1.56,
    );
  }
  // Panoramic scoreboard and timing tower
  box(30, 11, -67, 87, 20, 4, navy);
  sign(
    texture(2048, 448, (c, w, h) => {
      c.fillStyle = "#05192a";
      c.fillRect(0, 0, w, h);
      c.font = "italic 900 101px Arial";
      c.fillStyle = "white";
      c.fillText("MAMO BOAT", 42, 119);
      c.fillStyle = "#69e5ff";
      c.fillText("MINATO  GRAND  PRIX", 859, 119);
      for (let i = 0; i < 6; i++) {
        c.fillStyle = palette[i];
        c.fillRect(i * 336 + 21, 160, 317, 259);
        c.fillStyle = i === 4 || !i ? "#0b1933" : "white";
        c.font = "italic 900 221px Arial";
        c.fillText(i + 1, i * 336 + 107, 369);
      }
    }),
    30,
    11,
    -64.8,
    85.6,
    18,
  );
  for (let x of [-12, 12]) box(x, 6, -65, 0.9, 12, 0.8, silver);
  const clock = texture(512, 512, (c, w, h) => {
    c.fillStyle = "#071937";
    c.fillRect(0, 0, w, h);
    c.translate(256, 256);
    for (let i = 0; i < 60; i++) {
      c.fillStyle = i % 5 ? "#b0d7ff" : "#fff";
      c.fillRect(-4, -233, 8, i % 5 ? 16 : 41);
      c.rotate(Math.PI / 30);
    }
  });
  box(0, 9, 59, 2, 18, 2, silver);
  sign(clock, 0, 17, 57, 10, 10, Math.PI);
  const hand = box(0, 17, 56.8, 0.24, 4.6, 0.25, 0xff3131);
  root.attach(hand);
  hand.geometry = cube.clone().translate(0, 0.5, 0);
  const lamps = [];
  for (let side of [-1, 1])
    for (let k = -3; k <= 3; k++) {
      let x = k * 61 + 16,
        z = side * 63;
      box(x, 16, z, 0.58, 32, 0.58, silver);
      beam([x, 25, z], [x - 3, 31, z], 0.24, white);
      beam([x, 25, z], [x + 3, 31, z], 0.24, white);
      box(x, 32, z, 9, 3.8, 0.78, navy);
      if (night) {
        let glow = texture(450, 160, (c) => {
          c.fillStyle = "#498bd1";
          c.fillRect(0, 0, 450, 160);
          for (let i = 0; i < 9; i++)
            for (let j = 0; j < 3; j++) {
              c.fillStyle = "#ffffff";
              c.fillRect(i * 50 + 2, j * 53 + 2, 46, 48);
            }
        });
        sign(glow, x, 32, z - side * 0.8, 9, 3.6, side > 0 ? Math.PI : 0);
      }
      if (!night)
        for (let i = -4; i <= 4; i++)
          for (let j = -1; j <= 1; j++)
            box(
              x + i * 0.97,
              32 + j * 1.12,
              z - side * 0.51,
              0.82,
              0.87,
              0.34,
              white,
            );
      lamps.push([x, 32, z - side * 0.9]);
    }
  // Fixed turn buoys and distance poles
  for (let side of [-1, 1]) {
    let x = side * L;
    for (let j = 0; j < 4; j++)
      obj(
        new T.CylinderGeometry(0.8 - j * 0.18, 0.98 - j * 0.18, 0.43, 28),
        j % 2 ? 0xf32b32 : white,
        x,
        0.22 + j * 0.43,
        0,
      );
    box(x, 2, 0, 0.06, 0.84, 0.06, white);
    for (let k = 0; k < 6; k++) {
      let px = side * (k * 25);
      if (!k && side < 0) continue;
      for (let j = 0; j < 6; j++)
        box(
          px,
          j * 0.71 + 0.36,
          0,
          0.25,
          0.71,
          0.25,
          j % 2 ? white : k ? blue : 0xff3311,
        );
      if (k)
        sign(
          texture(256, 100, (c) => {
            c.fillStyle = "#16334f";
            c.fillRect(0, 0, 256, 100);
            c.fillStyle = "white";
            c.font = "bold 88px Arial";
            c.textAlign = "center";
            c.fillText(k * 25, 128, 82);
          }),
          px,
          4.6,
          0,
          4.2,
          1.6,
          -Math.PI / 2,
        );
    }
  }
  for (let i = -49; i <= 49; i++) {
    if (Math.abs(i) < 3) continue;
    box(i * 3, 0.13, 0, 2.83, 0.26, 0.34, Math.abs(i) % 2 ? white : 0xf04534);
  }
  for (let j = 1; j < 60; j++) box(0, 0.027, j, 0.18, 0.022, 0.55, white);
  batch(staticSet, matte);
  if (night) {
    const strip = texture(512, 32, (c) => {
      c.fillStyle = "#4888cc";
      c.fillRect(0, 0, 512, 32);
      c.fillStyle = "#ffefce";
      for (let i = 0; i < 12; i++) c.fillRect(i * 43, 0, 40, 32);
    });
    for (let h of [12, 16.6, 20.6])
      sign(strip, 0, h, h > 20 ? 57.65 : 69.2, 294, 0.39, Math.PI, 19);
    const t = texture(128, 128, (c) => {
      let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      ["#ffffff", "#c3ebff9a", "#72acff30", "#609aff00"].forEach((s, i) =>
        g.addColorStop([0, 0.07, 0.32, 1][i], s),
      );
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    let mat = new T.SpriteMaterial({
      map: t,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    for (let p of lamps) {
      let o = new T.Sprite(mat);
      o.scale.set(38, 24, 1);
      o.position.set(...p);
      root.add(o);
    }
  }
  return { root, hand };
}
