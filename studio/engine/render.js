import * as T from "three";
import { arena, batch, prepare, texture } from "./arena.js";
import { bay, effects } from "./water.js";
import { shipyard } from "./hull.js";
import { L, clamp, smooth, wrap } from "./sim.mjs";
export function renderer(canvas, params) {
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  gl.info.autoReset = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(49, 1, 0.045, 1050);
  camera.layers.enable(1);
  const hemi = new T.HemisphereLight(),
    sun = new T.DirectionalLight();
  sun.position.set(54, 70, -35);
  scene.add(hemi, sun);
  const lake = bay(scene),
    fx = effects(scene, lake.U);
  const { makeHull, animateRider } = shipyard(scene, gl);
  const shadowTex = texture(128, 128, (c) => {
    let g = c.createRadialGradient(64, 64, 5, 64, 64, 64);
    g.addColorStop(0, "#001728ee");
    g.addColorStop(1, "#00183000");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const shade = new T.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const models = Array.from({ length: 6 }, (_, i) => {
    let m = makeHull(i);
    if (!(params.has("qa") && params.has("raw"))) prepare(m);
    else m.g.scale.set(0.705, 0.81, 0.814);
    m.shadow = new T.Mesh(new T.PlaneGeometry(4.8, 2.3), shade);
    m.shadow.rotation.order = "YXZ";
    m.shadow.rotation.x = -Math.PI / 2;
    scene.add(m.shadow);
    return m;
  });
  const venues = [];
  let venue,
    frame = 0,
    refresh = true,
    theta = 0,
    view = "",
    lastNight,
    currentTier;
  // Advisory line at both turns. Always leaves the helm to the player.
  const marker = new T.Vector3();
  const guide = new T.InstancedMesh(
    new T.PlaneGeometry(0.43, 1.28),
    new T.MeshBasicMaterial({
      color: 0x7affee,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
    46,
  );
  const pose = new T.Object3D();
  for (let dir of [-1, 1])
    for (let j = 0; j < 23; j++) {
      let a = (j * Math.PI) / 22;
      pose.rotation.order = "YXZ";
      pose.rotation.set(-Math.PI / 2, a + Math.PI / 2, 0);
      pose.position.set(
        dir * (L - 5 + 21 * Math.sin(a)),
        0.081,
        dir * 21 * Math.cos(a),
      );
      pose.updateMatrix();
      guide.setMatrixAt(j + (dir > 0 ? 0 : 23), pose.matrix);
    }
  scene.add(guide);
  function lighting(night) {
    if (lastNight === night) return;
    lastNight = night;
    refresh = true;
    if (venue) venue.root.visible = false;
    venue = venues[+night] ??= arena(scene, night);
    venue.root.visible = true;
    scene.fog = new T.FogExp2(
      night ? 0x263663 : 0xb5d7ef,
      night ? 0.00485 : 0.0038,
    );
    hemi.color.set(night ? 0xa7c9ff : 0xf2f9ff);
    hemi.groundColor.set(night ? 0x546fb1 : 0x779aad);
    hemi.intensity = night ? 1.62 : 1.97;
    sun.color.set(night ? 0xbbdcff : 0xffeed7);
    sun.intensity = night ? 2.31 : 2.9;
  }
  function draw(r, opts, dt, clock) {
    const { night, tier, cam, menu } = opts;
    const b = r.p,
      aspect = innerWidth / innerHeight;
    const ratio = Math.min(
      [0.76, 1.35, 2.2][tier],
      devicePixelRatio,
      Math.sqrt([300000, 930000, 1960000][tier] / (innerWidth * innerHeight)),
    );
    const width = Math.floor(innerWidth * ratio),
      height = Math.floor(innerHeight * ratio);
    if (
      canvas.width !== width ||
      canvas.height !== height ||
      currentTier !== tier
    ) {
      gl.setSize(width, height, false);
      camera.aspect = aspect;
      refresh = true;
      currentTier = tier;
    }
    lighting(night);
    guide.visible = !r.turnAim && r.laps === 1 && !menu && !b.crash;
    let shot = menu ? "hero" : b.crash ? "chase" : cam;
    if (shot !== view) {
      view = shot;
      theta = b.yaw;
      refresh = true;
    }
    // Let the camera trail the velocity vector. The boat may yaw inside the
    // frame without immediately dragging the entire horizon with it.
    const slide = clamp(wrap(b.course - b.yaw), -0.41, 0.41);
    const turning = b.crash ? 0 : b.load;
    const follow = b.yaw + slide * (shot === "pov" ? 0.07 : 0.81);
    theta +=
      wrap(follow - theta) * (1 - Math.exp(-(shot === "pov" ? 15 : 7) * dt));

    let speed = clamp(b.v / 22, 0, 1),
      bob = b.y * 0.57 + speed * 0.006 * Math.sin(clock * 39),
      ang = menu ? b.yaw : theta;
    let c = Math.cos(ang),
      s = Math.sin(ang);
    function at(x, h, z = 0) {
      return new T.Vector3(b.x + c * x - s * z, h, b.z + s * x + c * z);
    }
    camera.up.set(0, 1, 0);
    if (menu) {
      camera.fov = aspect < 1 ? 55 : clamp(74 / aspect, 34, 52);
      let d = aspect < 1 ? 1.88 : 1.27;
      camera.position.copy(at(-2.65 * d, 1.235 * d, 2.61 * d));
      camera.lookAt(at(-0.73, aspect < 1 ? 1.0 : 0.58, aspect < 1 ? 0 : -1.28));
      camera.rotateZ(-0.047);
    } else if (shot === "pov") {
      camera.fov = 75 + speed * 7;
      camera.position.copy(at(0.326, 0.86 + 0.346 * turning + bob, 0.31 * b.r));
      camera.lookAt(at(11, -0.9, b.r * 3.65));
      camera.rotateZ(-b.roll * 0.36);
    } else if (shot === "wide") {
      camera.fov = 49;
      camera.position.copy(at(-12.9, 8.9, -b.r * 3));
      camera.lookAt(at(4, 0.1, b.r * 3));
    } else {
      camera.fov = 48 + speed * 7 + turning * 4;
      // Rise over the pack without snapping to a fixed broadcast angle.
      const lift = opts.lift || 0;
      camera.fov += lift * 4;
      camera.position.copy(
        at(
          (aspect < 1 ? -7.9 : -6.15) -
            speed * 0.58 -
            turning * 1.96 -
            lift * 5,
          2.49 +
            bob +
            0.4 * speed +
            1.61 * turning +
            lift * (aspect < 1 ? 19 : 10.8),
          -b.r * 1.02 + lift * 3,
        ),
      );
      const focus = at(5.65 - lift * 2, -0.16, b.r * (aspect < 1 ? 1.83 : 4.4));
      // Share the frame with the mark and the inside boats through entry.
      const delta = new T.Vector3(L - focus.x, 0, -focus.z).clampLength(0, 10);
      camera.lookAt(focus.addScaledVector(delta, 0.32 * lift));
      camera.rotateZ(-b.roll * 0.09);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    venue.hand.rotation.z = (-r.t * Math.PI) / 6;
    for (let [i, m] of models.entries()) {
      let a = r.boats[i];
      m.g.visible = m.shadow.visible = !a.finish || a === b;
      const hero = menu && a === b;
      m.g.position.set(a.x, a.y - 0.145, a.z);
      m.g.rotation.set(hero ? -0.105 : a.roll, -a.yaw, a.pitch, "YXZ");
      m.shadow.position.set(a.x - 0.12, 0.02, a.z + 0.08);
      m.shadow.rotation.y = -a.yaw;
      let far =
        !menu &&
        !!m.far &&
        !(params.has("qa") && params.has("full")) &&
        camera.position.distanceToSquared(m.g.position) >
          ([18, 30, 68][tier] + (opts.lift || 0) * 12) ** 2;
      if (m.far) {
        m.far.visible = far;
        for (let part of m.detail) part.visible = !far;
      }
      if (!far) {
        m.rider.visible = !(a === b && shot === "pov") && a.crash < 0.51;
        animateRider(
          m,
          hero ? { ...a, r: -0.86, steer: -1, v: 19, load: 0.92 } : a,
          true,
        );
        m.motor.rotation.y = a.steer * 0.34;
        m.prop.rotation.x = clock * 36;
      }
    }
    fx(r.boats, clock, tier, height, r.frame);
    gl.info.reset();
    // Reflection maps contain the venue; omission of dynamic hulls prevents trailing ghosts.
    if (tier !== 2) {
      for (let m of models) {
        m.wasVisible = m.g.visible;
        m.g.visible = false;
        m.shadow.visible = false;
      }
    }
    lake.update(gl, camera, frame++, tier, clock, night, refresh);
    refresh = false;
    if (tier !== 2)
      for (let m of models) m.g.visible = m.shadow.visible = m.wasVisible;
    gl.render(scene, camera);
    marker.set(b.gate % 4 === 3 ? -L : L, 2.25, 0).project(camera);
    return {
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      width,
      height,
      marker,
    };
  }
  return { draw, gl };
}
