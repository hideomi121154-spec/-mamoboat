// Adapted from MAMO BOAT Race Lab v1.9c7, procedural hull and two-link IK.
import * as THREE from "three";
import { clamp, wrap, lerp, smooth } from "./sim.mjs";
export function shipyard(scene, renderer) {
  function turnVisualLoad(p) {
    const rate = clamp(p.turnRate ?? p.r ?? p.yawRate ?? 0, -1.5, 1.5),
      speed = Math.max(0, p.v),
      slip = Math.abs(p.slip ?? wrap((p.yaw ?? 0) - (p.course ?? 0)));
    return (
      smooth(3, 17, speed) *
      clamp(Math.max((Math.abs(rate) * speed) / 8.5, slip * 2.4), 0, 1)
    );
  }
  // Read-only articulated rider: hull-local coordinates, +X forward, Y up.
  const RIG_ARM = [0.37, 0.38];
  function rigDist(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }
  function rigElbow(a, b, l1, l2, bias) {
    let delta = b.map((x, i) => x - a[i]),
      d = Math.max(1e-6, Math.hypot(...delta)),
      n = delta.map((x) => x / d),
      dot = bias.reduce((v, x, i) => v + x * n[i], 0),
      p = bias.map((x, i) => x - dot * n[i]),
      pLen = Math.hypot(...p);
    if (pLen < 1e-6) {
      p = [-n[1], n[0], 0];
      pLen = Math.hypot(...p) || 1;
    }
    let reach = clamp(d, Math.abs(l1 - l2) + 0.0001, l1 + l2 - 0.0001),
      along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach),
      bend = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    return a.map((x, i) => x + n[i] * along + (p[i] / pLen) * bend);
  }
  function riderPose(b, enhanced = false) {
    const speed = smooth(2, 19, b.v),
      steer = clamp(b.steer, -1, 1),
      bank = clamp(b.roll, -0.3, 0.3);
    const sign = clamp(b.r * 2.2 + steer * 0.23, -1, 1);
    const load = clamp(b.load ?? 0, 0, 1);
    const turn = clamp(0.8 * load + 0.2 * turnVisualLoad(b), 0, 1);
    const tuck = speed * (1 - turn);
    const lean = sign * turn;
    // A low kneeling tuck opens into a braced squat. Keep the inside knee
    // forward, the outside boot planted and the hands on independent controls.
    const hip = [
      -0.585 + 0.14 * turn,
      0.853 - 0.035 * tuck + 0.404 * turn,
      lean * 0.133,
    ];
    const chest = [
      -0.115 + 0.132 * tuck + 0.093 * turn,
      1.205 - 0.193 * tuck + 0.26 * turn,
      0.372 * lean,
    ];
    const head = [
      chest[0] + 0.305,
      chest[1] + 0.202 - 0.052 * tuck,
      chest[2] + lean * 0.139,
    ];
    const wheel = steer * 0.98,
      lever = 0.43 - 0.83 * b.gas;
    let legs = [],
      arms = [];
    for (const q of [-1, 1]) {
      const outside = 0.5 - 0.5 * sign * q;
      const ankle = [
        -0.782 + turn * (0.043 + 0.206 * outside),
        0.594,
        q * (0.229 + 0.088 * turn),
      ];
      const hipJoint = [hip[0], hip[1] - 0.034, hip[2] + q * 0.152];
      const knee = [
        -0.1 + 0.107 * turn,
        0.63 + turn * (0.272 + 0.047 * outside),
        q * 0.222 + 0.166 * lean,
      ];
      const shoulder = [
        chest[0] + 0.018,
        chest[1] - 0.057 + 0.044 * lean * q,
        chest[2] + q * 0.209,
      ];
      const hand =
        q > 0
          ? [
              0.428,
              0.826 - 0.187 * Math.sin(wheel),
              0.035 + 0.187 * Math.cos(wheel),
            ]
          : [
              0.056 - 0.285 * Math.sin(lever),
              0.611 + 0.285 * Math.cos(lever),
              -0.381,
            ];
      const elbow = rigElbow(shoulder, hand, RIG_ARM[0], RIG_ARM[1], [
        -0.52,
        -0.75,
        q * 0.86,
      ]);
      legs.push({ hip: hipJoint, knee, ankle });
      arms.push({ shoulder, elbow, hand });
    }
    return {
      hip,
      chest,
      head,
      legs,
      arms,
      steer,
      bank,
      turn,
      speed,
      lean,
      wheel,
      lever,
      helmetYaw: clamp(-b.r * 0.39 - steer * 0.115, -0.53, 0.53),
      helmetPitch: clamp(
        0.12 + 0.07 * tuck - 0.115 * turn - b.pitch * 0.45,
        -0.14,
        0.27,
      ),
    };
  }
  const mat = (c) =>
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }),
    white = mat(0xf1f1ee),
    dark = mat(0x233744),
    gray = mat(0x667b8c),
    colors = [0xf3f5f5, 0x24272d, 0xed3844, 0x2679ef, 0xffce27, 0x35bd70];
  function box(w, h, d, m, x, y, z, parent = scene) {
    let o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  // Original procedural hydroplane model: +X is forward; Y is up.
  const hullPaint = new THREE.MeshPhysicalMaterial({
    color: 0xf5f4e9,
    roughness: 0.29,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.17,
  });
  const underside = new THREE.MeshStandardMaterial({
    color: 0xa49a85,
    roughness: 0.55,
  });
  const rubber = mat(0x15212b),
    metal = new THREE.MeshStandardMaterial({
      color: 0x8996a1,
      roughness: 0.38,
      metalness: 0.65,
    });
  const motorCover = new THREE.MeshStandardMaterial({
    color: 0x414d58,
    roughness: 0.32,
    metalness: 0.22,
  });
  const visor = new THREE.MeshStandardMaterial({
    color: 0x142b3b,
    roughness: 0.17,
    metalness: 0.38,
  });
  const vest = mat(0x303e4b);
  const sphereGeo = new THREE.SphereGeometry(1, 12, 9);
  const trimGeo = new THREE.SphereGeometry(1, 8, 5);
  const pipeGeo = new THREE.CapsuleGeometry(1, 1, 2, 6);
  const limbGeo = new THREE.CapsuleGeometry(1, 1, 3, 8);
  function oval(parent, m, x, y, z, sx, sy, sz) {
    const o = new THREE.Mesh(
      Math.max(sx, sy, sz) < 0.128 ? trimGeo : sphereGeo,
      m,
    );
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    parent.add(o);
    return o;
  }
  function rod(parent, m, a, b, r) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      d = B.clone().sub(A);
    const o = new THREE.Mesh(r < 0.052 ? pipeGeo : limbGeo, m);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      d.clone().normalize(),
    );
    o.scale.set(r, Math.max(0.01, d.length() / 3), r);
    parent.add(o);
    return o;
  }
  const hullRows = [
    [-1.94, 0.72, 0.39, 0.14],
    [-1.7, 0.77, 0.435, 0.125],
    [-1.45, 0.79, 0.46, 0.12],
    [-0.5, 0.82, 0.48, 0.1],
    [0.52, 0.79, 0.46, 0.12],
    [1.25, 0.63, 0.45, 0.17],
    [1.65, 0.48, 0.445, 0.22],
    [1.88, 0.35, 0.42, 0.26],
    [2.17, 0.035, 0.37, 0.34],
  ];
  function deckHeight(x) {
    for (let i = 1; i < hullRows.length; i++)
      if (x <= hullRows[i][0]) {
        let a = hullRows[i - 1],
          b = hullRows[i],
          t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
        return lerp(a[2], b[2], t * t * (3 - 2 * t));
      }
    return hullRows.at(-1)[2];
  }
  let hullGeo = null;
  function hydroHull(parent) {
    const rows = hullRows;
    // Interpolated longitudinal sections with rounded chines and a broad, nearly flat deck.
    const ring = [
      [-1, 0],
      [-0.985, 0.11],
      [-0.96, 0.31],
      [-0.91, 0.54],
      [-0.84, 0.8],
      [-0.72, 0.98],
      [-0.53, 1.02],
      [-0.3, 1.04],
      [0, 1.06],
      [0.3, 1.04],
      [0.53, 1.02],
      [0.72, 0.98],
      [0.84, 0.8],
      [0.91, 0.54],
      [0.96, 0.31],
      [0.985, 0.11],
      [1, 0],
      [0.8, -0.012],
      [0.6, -0.019],
      [0.4, -0.024],
      [0.2, -0.027],
      [0, -0.028],
      [-0.2, -0.027],
      [-0.4, -0.024],
      [-0.6, -0.019],
      [-0.8, -0.012],
    ];
    let p = [],
      idx = [],
      sections = [];
    for (let i = 0; i < rows.length - 1; i++) {
      const a = rows[i],
        b = rows[i + 1];
      for (let k = 0; k < 5; k++) {
        let t = k / 5,
          e = t * t * (3 - 2 * t);
        sections.push([
          lerp(a[0], b[0], t),
          lerp(a[1], b[1], e),
          lerp(a[2], b[2], e),
          lerp(a[3], b[3], e),
        ]);
      }
    }
    sections.push(rows.at(-1));
    for (const [x, w, top, bot] of sections)
      for (const [z, d] of ring) p.push(x, lerp(top, bot, d), z * w);
    const n = ring.length;
    for (let i = 0; i < sections.length - 1; i++)
      for (let j = 0; j < n; j++) {
        let a = i * n + j,
          b = (i + 1) * n + j,
          c = (i + 1) * n + ((j + 1) % n),
          d = i * n + ((j + 1) % n);
        idx.push(a, b, c, a, c, d);
      }
    let end = (sections.length - 1) * n;
    for (let k = 1; k < n - 1; k++)
      idx.push(0, k, k + 1, end, end + k + 1, end + k);
    if (!hullGeo) {
      hullGeo = new THREE.BufferGeometry();
      hullGeo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      hullGeo.setIndex(idx);
      hullGeo.computeVertexNormals();
    }
    const mesh = new THREE.Mesh(hullGeo, hullPaint);
    parent.add(mesh);
    // Low planing rails, exposed transom and two thin protective strips.
    for (const z of [-0.58, 0.58]) {
      box(2.75, 0.075, 0.18, underside, -0.48, 0.11, z, parent);
      box(2.7, 0.055, 0.055, rubber, -0.58, 0.39, z * 1.25, parent);
    }
  }
  function deckPatch(parent, m, points, y) {
    const shape = new THREE.Shape();
    shape.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) shape.lineTo(...points[i]);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape),
      a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) {
      let x = a.getX(i),
        z = -a.getY(i);
      a.setXYZ(i, x, deckHeight(x) + 0.023 + (y - 0.491), z);
    }
    a.needsUpdate = true;
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m);
    parent.add(mesh);
    return mesh;
  }
  function numberMaterial(i) {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 256;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#f4f6f2";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#b9c0c6";
    ctx.lineWidth = 10;
    ctx.strokeRect(9, 9, 238, 238);
    ctx.fillStyle = "#131e28";
    ctx.font = "bold 210px Arial,sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), 128, 138);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
  }
  function numberPlate(parent, m, x, y, z, angle, w = 0.45, h = 0.36) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    o.position.set(x, y, z);
    o.rotation.y = angle;
    parent.add(o);
  }
  function makeHull(i) {
    const g = new THREE.Group();
    g.rotation.order = "YXZ";
    const col = new THREE.MeshPhysicalMaterial({
      color: colors[i],
      roughness: 0.3,
      clearcoat: 0.7,
      clearcoatRoughness: 0.19,
    });
    const num = numberMaterial(i);
    hydroHull(g);
    // Broad flat nose, colored side panels and dark recessed-looking cockpit.
    for (const side of [-1, 1]) {
      deckPatch(
        g,
        col,
        [
          [-1.78, side * 0.66],
          [-0.4, side * 0.77],
          [0.65, side * 0.71],
          [1.69, side * 0.37],
          [0.85, side * 0.27],
          [-0.78, side * 0.39],
          [-1.78, side * 0.45],
        ],
        0.491,
      );
      box(1.62, 0.13, 0.105, col, -0.65, 0.51, side * 0.65, g);
      numberPlate(
        g,
        num,
        -0.72,
        0.43,
        side * 0.836,
        side > 0 ? 0 : Math.PI,
        0.45,
        0.32,
      );
      // Protective gunwale trim and narrow, flush racing stripe.
      const edge = [
        [-1.78, side * 0.7],
        [-0.55, side * 0.79],
        [0.52, side * 0.76],
        [1.25, side * 0.6],
        [1.87, side * 0.32],
        [2.1, side * 0.05],
      ];
      for (let k = 1; k < edge.length; k++) {
        const [x0, z0] = edge[k - 1],
          [x1, z1] = edge[k];
        rod(
          g,
          rubber,
          [x0, deckHeight(x0) + 0.008, z0],
          [x1, deckHeight(x1) + 0.008, z1],
          0.018,
        );
      }
      deckPatch(
        g,
        white,
        [
          [0.69, side * 0.46],
          [1.69, side * 0.32],
          [1.88, side * 0.23],
          [1.63, side * 0.27],
          [0.65, side * 0.4],
        ],
        0.506,
      );
    }
    deckPatch(
      g,
      col,
      [
        [0.38, -0.28],
        [1.77, -0.29],
        [2.09, 0],
        [1.77, 0.29],
        [0.38, 0.28],
      ],
      0.491,
    );
    box(1.62, 0.045, 0.76, rubber, -0.52, 0.495, 0, g);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x5d6870,
      roughness: 0.93,
    });
    for (let k = 0; k < 7; k++)
      box(0.075, 0.018, 0.61, floorMat, -1.13 + k * 0.18, 0.526, 0, g);
    for (const z of [-0.3, 0.3]) {
      box(0.3, 0.018, 0.14, metal, -1.06, 0.539, z, g);
      box(0.32, 0.017, 0.15, rubber, -0.3, 0.543, z, g);
    }
    const cockpitEdge = mat(0x344957);
    for (const z of [-0.405, 0.405]) {
      box(1.65, 0.055, 0.052, cockpitEdge, -0.52, 0.526, z, g);
      box(0.56, 0.025, 0.065, metal, -1.51, 0.426, z * 1.3, g);
    }
    for (let k = 0; k < 4; k++)
      for (const z of [-0.31, 0.31])
        oval(g, metal, -1.27 + k * 0.44, 0.526, z, 0.027, 0.014, 0.027);
    // Narrow bow deck accent follows the curved deck instead of floating above it.
    deckPatch(
      g,
      metal,
      [
        [0.74, -0.037],
        [1.85, -0.037],
        [2.1, 0],
        [1.85, 0.037],
        [0.74, 0.037],
      ],
      0.503,
    );
    box(0.17, 0.17, 0.7, col, 0.43, 0.56, 0, g);
    box(0.18, 0.15, 0.75, col, -1.43, 0.54, 0, g);
    // Outboard: sculpted cowling, lower gear case, mounting clamp and propeller.
    const motor = new THREE.Group();
    motor.position.set(-1.99, 0.24, 0);
    g.add(motor);
    box(0.19, 0.49, 0.56, metal, 0.12, 0.24, 0, motor);
    oval(motor, motorCover, -0.2, 0.6, 0, 0.32, 0.36, 0.32);
    const motorTrim = new THREE.MeshPhysicalMaterial({
      color: 0x394653,
      metalness: 0.24,
      roughness: 0.3,
      clearcoat: 0.5,
    });
    oval(motor, motorTrim, -0.19, 0.775, 0, 0.29, 0.16, 0.29);
    box(0.43, 0.4, 0.49, motorCover, -0.18, 0.52, 0, motor);
    box(0.48, 0.08, 0.52, metal, -0.17, 0.32, 0, motor);
    box(0.17, 0.47, 0.18, metal, -0.22, 0.08, 0, motor);
    oval(motor, motorCover, -0.29, -0.12, 0, 0.23, 0.12, 0.11);
    box(0.43, 0.05, 0.4, metal, -0.23, 0.05, 0, motor);
    const prop = new THREE.Group();
    prop.position.set(-0.48, -0.1, 0);
    motor.add(prop);
    for (let k = 0; k < 3; k++) {
      const blade = box(0.04, 0.15, 0.07, metal, 0, 0, 0, prop);
      const theta = (k * Math.PI * 2) / 3;
      blade.position.set(0, Math.cos(theta) * 0.115, Math.sin(theta) * 0.115);
      blade.rotation.x = theta;
    }
    for (let k = 0; k < 5; k++)
      box(0.012, 0.025, 0.3, rubber, -0.505, 0.52 + k * 0.061, 0, motor);
    for (const q of [-1, 1]) {
      for (let k = 0; k < 4; k++)
        box(
          0.18,
          0.021,
          0.014,
          rubber,
          -0.18,
          0.54 + k * 0.048,
          q * 0.264,
          motor,
        );
      box(0.33, 0.045, 0.012, col, -0.18, 0.71, q * 0.278, motor);
      rod(motor, metal, [0.02, 0.18, q * 0.16], [0.14, 0.48, q * 0.21], 0.023);
    }
    rod(motor, rubber, [0.07, 0.45, 0.18], [0.31, 0.55, 0.25], 0.027);
    rod(motor, rubber, [0.31, 0.55, 0.25], [0.42, 0.37, 0.23], 0.026);
    const trim = mat(0xb9c5cb);
    for (let q of [-1, 1]) {
      box(0.3, 0.038, 0.012, trim, -0.21, 0.7, q * 0.285, motor);
      oval(motor, metal, 0.08, 0.33, q * 0.23, 0.043, 0.043, 0.024);
      rod(motor, rubber, [0.04, 0.44, q * 0.21], [0.2, 0.63, q * 0.26], 0.028);
    }
    oval(motor, metal, -0.49, -0.1, 0, 0.11, 0.055, 0.055);
    // The cockpit rig is driven by the same load state as the lateral force.
    const rider = new THREE.Group();
    g.add(rider);
    const suit = new THREE.MeshStandardMaterial({
        color: colors[i],
        roughness: 0.88,
      }),
      stitch = mat(0x526171),
      boot = mat(0x17232d),
      helmetMat = new THREE.MeshPhysicalMaterial({
        color: colors[i],
        roughness: 0.22,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      }),
      visorGlass = new THREE.MeshPhysicalMaterial({
        color: 0x182e40,
        metalness: 0.35,
        roughness: 0.14,
        clearcoat: 1,
      });
    const limb = (material) => new THREE.Mesh(limbGeo, material);
    function segment(material) {
      let o = limb(material);
      rider.add(o);
      return o;
    }
    const hips = oval(rider, suit, 0, 0, 0, 0.219, 0.17, 0.257),
      upper = new THREE.Group();
    rider.add(upper);
    oval(upper, vest, -0.017, -0.24, 0, 0.217, 0.218, 0.246);
    const torso = oval(upper, suit, 0, 0, 0, 0.255, 0.35, 0.275);
    const jacket = oval(upper, vest, -0.045, 0.018, 0, 0.264, 0.382, 0.294);
    const vestPanel = mat(colors[i]),
      reflective = new THREE.MeshStandardMaterial({
        color: 0xd4dce3,
        roughness: 0.45,
        metalness: 0.08,
      });
    for (const q of [-1, 1]) {
      oval(upper, vestPanel, -0.045, 0.045, q * 0.235, 0.215, 0.275, 0.079);
      rod(upper, stitch, [-0.23, 0.24, q * 0.1], [0.19, 0.24, q * 0.1], 0.037);
      rod(
        upper,
        reflective,
        [-0.15, 0.14, q * 0.28],
        [0.12, 0.14, q * 0.28],
        0.019,
      );
      rod(
        upper,
        boot,
        [-0.17, -0.09, q * 0.29],
        [0.15, -0.09, q * 0.29],
        0.025,
      );
    }
    box(0.035, 0.065, 0.075, metal, 0.205, -0.09, 0, upper);
    rod(upper, boot, [0.218, -0.16, 0], [0.218, 0.21, 0], 0.012);
    const chestStripe = oval(upper, suit, 0.195, 0.035, 0, 0.075, 0.21, 0.252);
    numberPlate(upper, num, -0.315, 0.04, 0, -Math.PI / 2, 0.358, 0.32);
    const legs = [-1, 1].map((q) => ({
      q,
      thigh: segment(suit),
      shin: segment(suit),
      pad: oval(rider, vest, 0, 0, 0, 0.14, 0.095, 0.125),
      boot: oval(rider, boot, 0, 0, 0, 0.16, 0.073, 0.105),
      heel: oval(rider, stitch, 0, 0, 0, 0.045, 0.035, 0.095),
    }));
    const arms = [-1, 1].map((q) => ({
      q,
      upper: segment(suit),
      lower: segment(suit),
      shoulder: oval(rider, suit, 0, 0, 0, 0.125, 0.12, 0.135),
      elbow: oval(rider, vest, 0, 0, 0, 0.095, 0.095, 0.09),
      glove: oval(rider, boot, 0, 0, 0, 0.093, 0.074, 0.084),
    }));
    const helmet = new THREE.Group();
    rider.add(helmet);
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 18),
      helmetMat,
    );
    shell.scale.set(0.269, 0.28, 0.251);
    helmet.add(shell);
    oval(helmet, boot, 0.157, 0.031, 0, 0.154, 0.137, 0.244);
    oval(helmet, visorGlass, 0.174, 0.038, 0, 0.145, 0.117, 0.231);
    // Recessed visor edge, crown stripe, side vents and helmet collar.
    const helmetAccent = mat(i === 0 ? 0x274c72 : 0xe7e9ed);
    oval(helmet, helmetAccent, -0.035, 0.257, 0, 0.145, 0.02, 0.049);
    for (const q of [-1, 1]) {
      oval(helmet, boot, 0.125, 0.158, q * 0.14, 0.058, 0.023, 0.035);
      oval(helmet, helmetAccent, -0.14, 0.015, q * 0.208, 0.055, 0.055, 0.019);
    }
    oval(helmet, boot, -0.02, -0.218, 0, 0.15, 0.043, 0.16);
    oval(helmet, helmetMat, 0.158, -0.127, 0, 0.153, 0.091, 0.195);
    for (const q of [-1, 1]) {
      oval(helmet, metal, 0.018, 0.023, q * 0.249, 0.048, 0.052, 0.018);
      oval(helmet, boot, 0.133, -0.087, q * 0.183, 0.071, 0.022, 0.042);
    }
    oval(helmet, stitch, -0.014, -0.208, 0, 0.139, 0.053, 0.143);

    // Helmet livery follows the curved shell; rear safety band, cheek patches and ear trim.
    for (let side of [-1, 1]) {
      for (let j = 0; j < 9; j++) {
        let a = j * 0.3 + 0.18,
          d = a + 0.32;
        let at = (t) => [
          0.265 * Math.cos(t),
          0.279 * Math.sin(t),
          side * 0.062,
        ];
        rod(helmet, i === 4 ? boot : white, at(a), at(d), 0.019);
      }
      oval(helmet, boot, 0.003, 0.009, side * 0.245, 0.079, 0.079, 0.015);
      oval(helmet, reflective, 0.003, 0.009, side * 0.258, 0.048, 0.048, 0.013);
      rod(
        helmet,
        helmetAccent,
        [-0.231, -0.064, side * 0.122],
        [-0.084, -0.096, side * 0.225],
        0.018,
      );
      rod(
        upper,
        reflective,
        [-0.22, 0.19, side * 0.185],
        [-0.25, -0.14, side * 0.136],
        0.021,
      );
      rod(
        upper,
        boot,
        [-0.247, -0.122, side * 0.137],
        [-0.152, -0.147, side * 0.288],
        0.035,
      );
      box(0.36, 0.068, 0.022, col, -0.18, 0.69, side * 0.297, motor);
      box(0.32, 0.014, 0.022, white, -0.18, 0.748, side * 0.297, motor);
      box(0.36, 0.02, 0.025, white, -0.18, 0.624, side * 0.318, motor);
      box(1.42, 0.055, 0.033, col, -0.32, 0.325, side * 0.779, g);
      box(1.31, 0.028, 0.037, boot, -0.31, 0.257, side * 0.762, g);
    }
    oval(helmet, boot, -0.248, -0.035, 0, 0.023, 0.078, 0.122);
    oval(
      helmet,
      i === 4 ? white : mat(0xe8ff38),
      -0.266,
      -0.035,
      0,
      0.014,
      0.031,
      0.101,
    );
    box(0.046, 0.064, 0.43, col, -0.502, 0.697, 0, motor);
    box(0.045, 0.023, 0.42, white, -0.503, 0.762, 0, motor);
    for (let k = 0; k < 4; k++)
      box(0.042, 0.025, 0.24, boot, -0.475, 0.8 + 0.023 * k, 0, motor);
    // Axle points forward. The right glove travels around the rim. The
    // left glove follows the throttle pivot beside the port coaming.
    const wheel = new THREE.Group(),
      lever = new THREE.Group();
    wheel.position.set(0.428, 0.826, 0.035);
    lever.position.set(0.056, 0.611, -0.381);
    g.add(wheel, lever);
    rod(g, metal, [0.67, 0.55, 0.035], [0.428, 0.826, 0.035], 0.039);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.187, 0.021, 7, 26),
      rubber,
    );
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);
    for (let j = 0; j < 3; j++)
      rod(
        wheel,
        metal,
        [0, 0, 0],
        [0, Math.sin(j * 2.094) * 0.185, Math.cos(j * 2.094) * 0.185],
        0.019,
      );
    oval(wheel, col, 0, 0, 0, 0.039, 0.052, 0.052);
    box(0.205, 0.122, 0.089, dark, 0.056, 0.586, -0.381, g);
    rod(lever, metal, [0, 0, 0], [0, 0.285, 0], 0.022);
    rod(lever, rubber, [0, 0.285, -0.052], [0, 0.285, 0.052], 0.041);
    // Low, tapered wood coamings and hand rails around the open cockpit.
    for (const side of [-1, 1]) {
      const face = new THREE.Shape();
      face.moveTo(-1.51, 0.475);
      face.lineTo(-1.36, 0.615);
      face.lineTo(0.3, 0.704);
      face.lineTo(0.62, 0.48);
      face.closePath();
      const guard = new THREE.Mesh(
        new THREE.ExtrudeGeometry(face, { depth: 0.049, bevelEnabled: false }),
        mat(0xc18c54),
      );
      guard.position.z = side * 0.462 - 0.024;
      g.add(guard);
      rod(
        g,
        white,
        [-1.35, 0.616, 0.462 * side],
        [0.31, 0.715, 0.462 * side],
        0.024,
      );
      rod(
        g,
        rubber,
        [0.31, 0.7, 0.462 * side],
        [0.62, 0.487, 0.462 * side],
        0.021,
      );
    }
    // Numbered motor cowling and triangular lane-colour pennant.
    numberPlate(motor, num, -0.539, 0.53, 0, -Math.PI / 2, 0.255, 0.185);
    rod(g, metal, [1.78, 0.46, 0], [1.78, 0.865, 0], 0.009);
    const flag = new THREE.BufferGeometry();
    flag.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [1.78, 0.857, 0, 1.78, 0.656, 0, 1.412, 0.722, 0.024],
        3,
      ),
    );
    flag.computeVertexNormals();
    g.add(new THREE.Mesh(flag, col));
    const rig = {
      hips,
      upper,
      torso,
      jacket,
      chestStripe,
      legs,
      arms,
      helmet,
      wheel,
      lever,
    };
    scene.add(g);
    // Contrast cuffs and elbow pads travel with the forearms.
    for (let a of arms) {
      oval(a.lower, reflective, 0, -0.58, 0, 1.025, 0.22, 1.025);
      oval(a.lower, boot, 0, -0.91, 0, 1.035, 0.29, 1.035);
    }

    return { g, rider, rig, motor, prop, i };
  }

  // Pose update uses the same endpoints at every quality level; no physical feedback.
  const rigA = new THREE.Vector3(),
    rigB = new THREE.Vector3(),
    rigD = new THREE.Vector3(),
    rigUp = new THREE.Vector3(0, 1, 0);
  function aimSegment(mesh, a, b, r) {
    rigA.set(...a);
    rigB.set(...b);
    rigD.copy(rigB).sub(rigA);
    let d = rigD.length();
    mesh.position.copy(rigA).add(rigB).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(rigUp, rigD.normalize());
    mesh.scale.set(r, Math.max(0.015, d / 3), r);
  }
  function animateRider(model, b, enhanced = false) {
    let p = riderPose(b, enhanced),
      r = model.rig;
    r.hips.position.set(...p.hip);
    r.wheel.rotation.x = p.wheel;
    r.lever.rotation.z = p.lever;
    rigA.set(...p.hip);
    rigB.set(...p.chest);
    rigD.copy(rigB).sub(rigA);
    r.upper.position.copy(rigA).add(rigB).multiplyScalar(0.5);
    r.upper.quaternion.setFromUnitVectors(rigUp, rigD.normalize());
    for (let i = 0; i < 2; i++) {
      let l = r.legs[i],
        v = p.legs[i];
      aimSegment(l.thigh, v.hip, v.knee, 0.13);
      aimSegment(l.shin, v.knee, v.ankle, 0.105);
      l.pad.position.set(...v.knee);
      l.boot.position.set(v.ankle[0] - 0.055, v.ankle[1], v.ankle[2]);
      l.heel.position.set(v.ankle[0] - 0.18, v.ankle[1], v.ankle[2]);
      let a = r.arms[i],
        w = p.arms[i];
      aimSegment(a.upper, w.shoulder, w.elbow, 0.1);
      aimSegment(a.lower, w.elbow, w.hand, 0.083);
      a.shoulder.position.set(...w.shoulder);
      a.elbow.position.set(...w.elbow);
      a.glove.position.set(...w.hand);
    }
    model.updateLimbs?.();
    r.helmet.position.set(...p.head);
    r.helmet.rotation.set(
      clamp(p.lean * 0.19 - p.bank * 0.3, -0.24, 0.24),
      p.helmetYaw,
      -p.helmetPitch,
      "YXZ",
    );
  }

  return { makeHull, animateRider };
}
