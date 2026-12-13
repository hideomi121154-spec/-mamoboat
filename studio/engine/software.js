// Perspective Canvas renderer for browsers that reject WebGL contexts.
// Uses the same world positions, heading, steering, roll and wave history.
export function software(canvas) {
  const c = canvas.getContext("2d"),
    art = ["day", "night"].map((name) => {
      const img = new Image();
      img.src = "./" + name + ".jpg";
      return img;
    });
  const colors = [
    "#f7fafb",
    "#233042",
    "#ff2f38",
    "#086cf8",
    "#ffca0c",
    "#1fce74",
  ];
  function draw(r, opt, dt, t) {
    let { night, menu, cam } = opt;
    const width = innerWidth,
      height = innerHeight,
      scale = Math.min(devicePixelRatio, [0.8, 1.25, 1.6][opt.tier]);
    if (
      canvas.width !== Math.floor(width * scale) ||
      canvas.height !== Math.floor(height * scale)
    ) {
      canvas.width = width * scale;
      canvas.height = height * scale;
    }
    c.setTransform(scale, 0, 0, scale, 0, 0);
    let p = r.p,
      wide = cam === "wide",
      pov = cam === "pov" && !p.crash;
    const lift = opt.lift || 0;
    const load = p.crash ? 0 : p.load;
    let angle =
        p.yaw + (pov ? 0 : Math.sin(p.course - p.yaw) * 0.78) + p.r * 0.14,
      cos = Math.cos(angle),
      sin = Math.sin(angle),
      back = wide ? 11 : pov ? -0.38 : 5.65 + 1.58 * load + lift * 7,
      h = wide
        ? 6.4
        : pov
          ? 1.02 + 0.28 * load
          : 2.33 + 1.12 * load + lift * 3.6;
    let focal = Math.min(height * (pov ? 0.78 : 1.08), width * 1.12),
      horizon = height * (wide ? 0.18 : 0.32 - lift * 0.19);
    function project(x, y, z) {
      let d = (x - p.x) * cos + (z - p.z) * sin + back,
        l = (z - p.z) * cos - (x - p.x) * sin;
      return [
        width / 2 + (l * focal) / d,
        horizon + ((h - y) * focal) / d,
        d,
        focal / d,
      ];
    }
    function poly(col, points) {
      if (points.some((v) => v[2] < 0.13)) return;
      c.beginPath();
      for (let v of points) c.lineTo(v[0], v[1]);
      c.closePath();
      c.fillStyle = col;
      c.fill();
    }
    function oval(q, w, h, color) {
      if (q[2] <= 0.15) return;
      c.beginPath();
      c.ellipse(q[0], q[1], w * q[3], h * q[3], 0, 0, 7);
      c.fillStyle = color;
      c.fill();
    }
    function bar(x, y, w, h, col) {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    }
    let sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, night ? "#031129" : "#2e8cda");
    sky.addColorStop(1, night ? "#67507b" : "#eefcfe");
    bar(0, 0, width, height, sky);
    for (let j = -1; j < width / 19 + 1; j++) {
      let x = j * 19 - ((p.yaw * 140) % 19),
        u = 12 + Math.sin(j * 0.27 + p.yaw) * 13 + Math.cos(j * 4) * 9;
      bar(x, horizon - u, 19, u, night ? "#162c58" : "#86b0c7");
    }
    let water = c.createLinearGradient(0, horizon, 0, height);
    water.addColorStop(0, night ? "#284d7f" : "#92d9ef");
    water.addColorStop(1, night ? "#040f33" : "#006288");
    bar(0, horizon, width, height, water);
    for (let j = 1; j < 1300; j++) {
      let n = (j * 0.618 + t * 0.003 + p.s * 0.009) % 1;
      n -= Math.floor(n);
      let x = ((((j * 3.7 - p.yaw * 0.9) % 1) + 1) % 1) * width;
      bar(
        x,
        horizon + height * n * n,
        (4 + 32 * n) * (0.8 + 0.3 * Math.sin(j)),
        0.7 + 1.1 * n,
        j % 3 ? "#c6ffff35" : "#00255126",
      );
    }
    const objects = [];
    function face(x, y, z, w, H, dx, dz, color) {
      let pts = [
        project(x, y, z),
        project(x + dx * w, y, z + dz * w),
        project(x + dx * w, y + H, z + dz * w),
        project(x, y + H, z),
      ];
      if (pts[0][2] > 0) objects.push([pts[0][2], () => poly(color, pts)]);
    }
    for (let s of [-1, 1]) {
      for (let j = -210; j < 210; j += 7) {
        face(j, 0, s * 60, 7, 2, 1, 0, j % 2 ? "#d8e4ea" : "#175695");
        if (Math.abs(j) < 150) {
          face(j, 2, s * 66, 7, 9, 1, 0, "#1a3f65");
          for (let k = 0; k < 3; k++)
            face(
              j,
              3 + k * 3,
              s * 66,
              6.7,
              1.6,
              1,
              0,
              night ? "#fbdd97" : "#93c5de",
            );
          face(j, 11, s * 66, 7, 1.2, 1, 0, "white");
          if (j % 35 === 0) face(j, 10, s * 66, 0.48, 15, 1, 0, "#59687a");
          if (j % 35 === 0) face(j - 3, 24, s * 66, 6, 2, 1, 0, "#ffffff");
        }
      }
      for (let j = -60; j < 60; j += 5)
        face(s * 207, 0, j, 5, 2, 0, 1, j % 2 ? "white" : "#216bb4");
      if (!r.turnAim && r.laps === 1 && !menu && !p.crash)
        for (let i = 0; i < 23; i++) {
          const angle = (i * Math.PI) / 22;
          oval(
            project(
              s * (145 + 21 * Math.sin(angle)),
              0.08,
              s * 21 * Math.cos(angle),
            ),
            0.46,
            0.09,
            "#62ffeda6",
          );
        }
      let mark = project(s * 150, 0, 0);
      objects.push([
        mark[2],
        () => {
          for (let j = 0; j < 10; j++)
            oval(
              project(s * 150, 0.18 * j, 0),
              0.92 - 0.066 * j,
              0.22,
              j % 4 < 2 ? "#ff3832" : "#fff",
            );
        },
      ]);
      for (let j = 1; j < 50; j++)
        oval(project(s * j * 3, 0, 0), 1.48, 0.18, j % 2 ? "#fff" : "#f44");
    }
    for (let j = 1; j < 60; j++) oval(project(0, 0.03, j), 0.22, 0.063, "#fff");
    for (let b of r.boats) {
      if (b.finish && b !== p) continue;
      for (let j = 1; j < 45; j++) {
        let a = b.trail[j];
        for (let s of [-1, 1]) {
          let w =
            s *
            (0.45 +
              0.19 * j +
              Math.max(0, -a.turn * s) * Math.min(5, j * 0.42));
          oval(
            project(a.x - w * Math.sin(a.yaw), 0.05, a.z + w * Math.cos(a.yaw)),
            0.56 + j * 0.032,
            0.12 + j * 0.009,
            j < 13 ? "#edffffc9" : "#e4ffff50",
          );
        }
      }
      let q = project(b.x, 0, b.z);
      objects.push([
        pov && b === p ? 0.28 : q[2],
        () => {
          function local(f, y, l) {
            let z = l * Math.cos(b.roll) - y * Math.sin(b.roll);
            return project(
              b.x + f * Math.cos(b.yaw) - z * Math.sin(b.yaw),
              y * Math.cos(b.roll) + l * Math.sin(b.roll) + b.y + f * b.pitch,
              b.z + f * Math.sin(b.yaw) + z * Math.cos(b.yaw),
            );
          }
          let color = colors[b.id - 1];
          for (let s of [-1, 1]) {
            poly("#e8f1f4", [
              local(-1.43, 0.1, 0.64 * s),
              local(-1.43, 0.32, 0.64 * s),
              local(0.59, 0.35, 0.52 * s),
              local(1.51, 0.3, 0),
              local(0.82, 0.1, 0.4 * s),
            ]);
            poly(
              color,
              [
                local(pov && b === p ? 0.58 : -1.43, 0.32, 0.64 * s),
                local(0.59, 0.35, 0.52 * s),
                local(1.51, 0.3, 0),
                local(0.58, 0.32, 0),
                local(-1.43, 0.32, 0),
              ].slice(0, pov && b === p ? 4 : 5),
            );
          }
          if (pov && b === p) return;
          poly("#ebeff2", [
            local(-1.43, 0.1, -0.64),
            local(-1.43, 0.32, -0.64),
            local(-1.43, 0.32, 0.64),
            local(-1.43, 0.1, 0.64),
          ]);
          for (let j = 0; j < 48; j++) {
            let age = (j * 0.339 + t * 2) % 1,
              s = j % 2 ? 1 : -1;
            oval(
              local(
                -0.65 - age * 2,
                0.07 + Math.sin(age * 3.14) * (0.26 + Math.max(0, -b.r * s)),
                s * (0.65 + age * (0.7 + 2.6 * Math.max(0, -b.r * s))),
              ),
              0.042,
              0.034,
              "#fbffffaa",
            );
          }
          if (b.crash < 0.5) {
            const rise = b.load * 0.37,
              lean = b.load * Math.max(-1, Math.min(1, b.r * 2));
            oval(local(-0.5, 0.5 + 0.5 * rise, lean * 0.13), 0.32, 0.24, color);
            oval(local(-0.32, 0.67 + rise, lean * 0.24), 0.32, 0.4, color);
            oval(local(-0.53, 0.73 + rise, lean * 0.24), 0.22, 0.24, "#172535");
            oval(local(0.15, 1.04 + rise, lean * 0.46), 0.206, 0.23, color);
            oval(local(0.15, 1.14 + rise, lean * 0.46), 0.14, 0.045, "#ebf7ff");
            let num = local(-0.57, 0.76 + rise, lean * 0.24);
            if (num[2] > 0.23) {
              c.fillStyle = "white";
              c.textAlign = "center";
              c.font = "bold " + Math.max(7, num[3] * 0.28) + "px Arial";
              c.fillText(b.id, num[0], num[1]);
            }
          }
          oval(local(-1.48, 0.44, 0), 0.23, 0.34, "#172a3b");
          oval(local(-1.52, 0.56, 0), 0.24, 0.056, color);
        },
      ]);
    }
    objects.sort((a, b) => b[0] - a[0]);
    for (let [z, fn] of objects) if (z > 0) fn();
    if (menu) {
      const img = art[+night];
      if (img.naturalWidth) {
        let d = Math.max(width / img.width, height / img.height);
        c.drawImage(
          img,
          (width - img.width * d) * 0.69,
          (height - img.height * d) * 0.5,
          img.width * d,
          img.height * d,
        );
      }
    }
    const m = project(r.p.gate % 4 === 3 ? -150 : 150, 2, 0);
    return {
      width: canvas.width,
      height: canvas.height,
      calls: "—",
      triangles: null,
      marker: {
        x: (2 * m[0]) / width - 1,
        y: 1 - (2 * m[1]) / height,
        z: m[2] > 0.2 ? 0.5 : -1,
      },
    };
  }
  return { draw };
}
