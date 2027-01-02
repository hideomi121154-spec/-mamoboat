import * as T from "three";
import { random } from "./arena.js";
function noiseMap() {
  const n = 256,
    texels = new Uint8Array(n * n * 4);
  for (let octave = 4; octave <= n; octave *= 2) {
    let vals = Float32Array.from({ length: octave * octave }, () => random());
    function value(x, y) {
      return vals[(x % octave) + octave * (y % octave)];
    }
    for (let i = 0; i < n * n; i++) {
      let u = ((i % n) * octave) / n,
        v = (Math.floor(i / n) * octave) / n,
        x = Math.floor(u),
        y = Math.floor(v),
        dx = u - x,
        dy = v - y;
      dx *= dx * (3 - 2 * dx);
      dy *= dy * (3 - 2 * dy);
      let a =
        (1 - dy) * ((1 - dx) * value(x, y) + dx * value(x + 1, y)) +
        dy * ((1 - dx) * value(x, y + 1) + dx * value(x + 1, y + 1));
      texels[i * 4 + 2] += a * 88 * Math.pow(4 / octave, 0.62);
    }
  }
  for (let i = 0; i < n * n; i++)
    for (let j = 0; j < 2; j++) {
      const a = j ? n : 1;
      texels[i * 4 + j] = Math.min(
        255,
        Math.max(
          0,
          128 +
            6 *
              (texels[4 * ((i + a) % (n * n)) + 2] -
                texels[4 * ((i + n * n - a) % (n * n)) + 2]),
        ),
      );
    }
  const map = new T.DataTexture(texels, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
export function bay(scene) {
  let noise = noiseMap(),
    target = new T.WebGLRenderTarget(640, 320),
    mirror = new T.PerspectiveCamera();
  const U = {
    noise: { value: noise },
    time: { value: 0 },
    night: { value: 0 },
    sun: { value: new T.Vector3(0.84, 0.36, -0.44).normalize() },
    ref: { value: target.texture },
    matrix: { value: new T.Matrix4() },
    lit: { value: 0 },
  };
  let shared = `
 varying vec3 P;
 uniform float time,night;
 uniform sampler2D noise;
 uniform vec3 sun;
 `;
  const sky = new T.Mesh(
    new T.SphereGeometry(760, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: U,
      vertexShader: `
 varying vec3 P;
 void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);}
 `,
      fragmentShader:
        shared +
        `
 void main(){
 vec3 d=normalize(P);
 float a=max(0.,dot(d,sun)),y=max(0.,d.y);
 vec2 uv=d.xz/(y+.14)*.16+time*.00044;
 float cloud=texture2D(noise,uv).b*.83+texture2D(noise,uv*3.21).b*.29;
 float fog=pow(1.-y,6.);
 vec3 day=mix(vec3(.036,.31,.73),vec3(.65,.88,1.),fog)+vec3(1.,.78,.52)*(.6*pow(a,19.)+3.*pow(a,330.)+4.*step(.99972,a));
 vec3 dusk=mix(vec3(.002,.006,.047),vec3(.095,.115,.30),fog)+vec3(.59,.146,.079)*pow(fog,2.)*pow(max(0.,d.x),3.);
 float cover=smoothstep(.343,.51,cloud)*smoothstep(.018,.18,y);
 vec3 color=mix(day,dusk,night);
 color=mix(color,mix(vec3(.91,.958,1.)+pow(a,10.),vec3(.057,.074,.169),night),cover*.91);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  let water = new T.Mesh(
    new T.PlaneGeometry(450, 140),
    new T.ShaderMaterial({
      uniforms: U,
      vertexShader: `
 varying vec3 P;
 void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}
 `,
      fragmentShader:
        shared +
        `
 uniform sampler2D ref;
 uniform mat4 matrix;
 uniform float lit;
 void main(){
 vec3 eye=cameraPosition-P;float dist=length(eye);eye/=dist;
 vec2 st=P.xz;
 vec2 a=texture2D(noise,st*vec2(.036,.074)+time*vec2(.016,.023)).rg-.5;
 vec3 b=texture2D(noise,st*vec2(.144,.108)-time*vec2(.037,.014)).rgb;
 vec2 c=texture2D(noise,st.yx*vec2(.47,.39)+time*.093).rg-.5;
 vec2 offset=(a*.43+(b.rg-.5)*.33+c*.22);
 vec3 N=normalize(vec3(offset.x,1.,offset.y));
 float F=pow(1.-clamp(dot(eye,N),0.,1.),3.);
 vec4 q=matrix*vec4(P,1.);
 vec2 uv=q.xy/q.w*.5+.5;
 uv+=offset*vec2(.115,.42)*(.4+.6*smoothstep(0.,12.,dist));
 vec3 r=texture2D(ref,clamp(uv,.002,.998)).rgb;
 r*=mix(vec3(.73,.88,1.),vec3(1.),smoothstep(1.,18.,dist));
 vec3 V=reflect(-eye,N);
 float glint=pow(max(0.,dot(V,sun)),540.);
 vec3 deep=mix(vec3(.001,.118,.195),vec3(.002,.012,.05),night);
 deep*=.63+1.2*b.b+offset.y*1.3;
 vec3 col=mix(deep,r,lit*(.076+.65*F));
 col+=vec3(1.,.89,.68)*glint*3.4*(1.-night);
 float shore=smoothstep(44.,61.,abs(st.y));
 col+=vec3(.012,.083,.078)*shore*(1.-night);
 if(night>.5){
 float x=st.x+V.x*(63.-abs(st.y))/max(.06,abs(V.z));
 float beam=pow(max(0.,cos((x-16.)*.103)),19.);
 col+=vec3(.23,.58,1.)*beam*(.073+max(0.,offset.y)*2.4)*abs(V.z);
 }
 col=mix(col,mix(vec3(.34,.63,.78),vec3(.028,.046,.12),night),smoothstep(100.,460.,dist)*.55);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  const v = new T.Vector3();
  return {
    U,
    noise,
    update(renderer, camera, frame, tier, t, night, refresh) {
      U.time.value = t;
      U.night.value = Number(night);
      sky.position.copy(camera.position);
      if (!refresh && frame % [5, 3, 2][tier]) return;
      let w = [224, 448, 832][tier];
      target.setSize(w, Math.round(w / camera.aspect));
      mirror.copy(camera);
      mirror.position.y *= -1;
      camera.getWorldDirection(v);
      v.y *= -1;
      mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      mirror.up.y *= -1;
      mirror.lookAt(v.add(mirror.position));
      mirror.updateMatrixWorld();
      U.matrix.value.multiplyMatrices(
        mirror.projectionMatrix,
        mirror.matrixWorldInverse,
      );
      water.visible = false;
      mirror.layers.set(0);
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      renderer.setRenderTarget(null);
      water.visible = true;
      U.lit.value = 1;
    },
  };
}
export function effects(scene, U) {
  const rows = 48,
    cols = 9,
    fans = 6 * rows * cols,
    fanRows = 10,
    fanCols = 6,
    total = fans + 12 * fanRows * fanCols,
    verts = new Float32Array(total * 3),
    coords = new Float32Array(total * 2),
    index = [];
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < rows - 1; j++)
      for (let k = 0; k < cols - 1; k++) {
        let n = (i * rows + j) * cols + k;
        index.push(n, n + cols, n + 1, n + 1, n + cols, n + cols + 1);
      }
  // Both sides of every hull share the foam buffer and material.
  for (let side = 0; side < 12; side++)
    for (let j = 0; j < fanRows - 1; j++)
      for (let k = 0; k < fanCols - 1; k++) {
        const n = fans + (side * fanRows + j) * fanCols + k;
        index.push(n, n + fanCols, n + 1, n + 1, n + fanCols, n + fanCols + 1);
      }
  let ribbon = new T.BufferGeometry();
  ribbon.setAttribute(
    "position",
    new T.BufferAttribute(verts, 3).setUsage(T.DynamicDrawUsage),
  );
  ribbon.setAttribute(
    "uv",
    new T.BufferAttribute(coords, 2).setUsage(T.DynamicDrawUsage),
  );
  ribbon.setIndex(index);
  let foam = new T.Mesh(
    ribbon,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: U,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
 varying vec2 q;varying vec3 p;
 void main(){p=position;q=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
 `,
      fragmentShader: `
 varying vec2 q;varying vec3 p;uniform sampler2D noise;uniform float time,night;
 void main(){
 float f=texture2D(noise,p.xz*.26+time*.046).b;
 float a=abs(q.x+.32*(f-.36));float crest=exp(-95.*(a-.73)*(a-.73));
 float froth=smoothstep(.21,.49,f+.12*crest+.15*(1.-a)*q.y);
 float mixA=clamp(crest*.68+froth*1.12*(1.-a),0.,1.)*q.y*(.54+.46*smoothstep(.26,.5,texture2D(noise,p.xz*.94-time*.042).b))*(1.-smoothstep(.78,1.,a));
 if(q.x>1.5){
   float edge=q.x-2.;
   float drops=texture2D(noise,p.xz*.91+p.y*.64-time*.30).b;
   mixA=q.y*(.32+.68*smoothstep(.15,.50,drops))*(1.-smoothstep(.48,1.,edge+.48*(.39-drops)));
 }
 gl_FragColor=vec4(mix(vec3(.81,.96,1.),vec3(.43,.70,.96),night),mixA);
 #include <colorspace_fragment>
 }`,
    }),
  );
  foam.layers.set(1);
  foam.frustumCulled = false;
  foam.renderOrder = 1;
  scene.add(foam);
  const pos = new Float32Array(6 * 800 * 3),
    attr = new Float32Array(6 * 800 * 2),
    seeds = Float32Array.from({ length: 6 * 800 * 4 }, random);
  const dust = new T.BufferGeometry();
  dust.setAttribute(
    "position",
    new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage),
  );
  dust.setAttribute(
    "data",
    new T.BufferAttribute(attr, 2).setUsage(T.DynamicDrawUsage),
  );
  U.height = { value: 400 };
  const spray = new T.Points(
    dust,
    new T.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      vertexShader: `
 attribute vec2 data; varying float intensity;uniform float height;
 void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(data.x*height/max(.2,-v.z),1.,70.);gl_Position=projectionMatrix*v;intensity=data.y*smoothstep(.32,1.15,-v.z);}
 `,
      fragmentShader: `
 varying float intensity;uniform float night;
 void main(){vec2 p=gl_PointCoord-.5;float f=max(0.,1.-4.*dot(p,p));gl_FragColor=vec4(mix(vec3(1.),vec3(.66,.83,1.),night),intensity*f*f);
 #include <colorspace_fragment>
 }`,
    }),
  );
  spray.layers.set(1);
  spray.frustumCulled = false;
  spray.renderOrder = 2;
  scene.add(spray);
  return (boats, t, tier, h, tick) => {
    let n = 0;
    U.height.value = h;
    for (let [i, b] of boats.entries()) {
      // Interpolate from the current transom back to the last 75 ms wake sample.
      const age0 = ((tick + 8) % 9) / 120;
      const tip = {
        x: b.x - 1.25 * Math.cos(b.yaw),
        z: b.z - 1.25 * Math.sin(b.yaw),
        speed: b.v,
        yaw: b.yaw,
        turn: b.crash ? 0 : b.r,
        drift: b.course - b.yaw,
      };
      for (let j = 0; j < rows; j++) {
        let p = j ? b.trail[j - 1] : tip,
          f = j / 47,
          s = Math.sin(p.yaw),
          c = Math.cos(p.yaw);
        // Cross-flow lifts a short, curved sheet at the outside chine.
        // Use sample ages so spray stays in the water as steering unwinds.
        if (j < fanRows) {
          const age = j ? age0 + (j - 1) * 0.075 : 0;
          const phase = Math.min(1, age / 0.59);
          for (let a = 0; a < 2; a++) {
            const side = a * 2 - 1;
            const power = b.finish
              ? 0
              : Math.min(1, p.speed / 17) *
                Math.min(
                  1,
                  Math.max(0, -side * p.turn) *
                    (0.43 + 3.7 * Math.abs(p.drift || 0)),
                );
            for (let k = 0; k < fanCols; k++) {
              const v = k / (fanCols - 1),
                n = fans + ((2 * i + a) * fanRows + j) * fanCols + k;
              const l = side * (0.56 + power * v * (0.45 + age * 9));
              const d = 1.23 - age * 2.65 - v * 0.48;
              verts[3 * n] = p.x - s * l + c * d;
              verts[3 * n + 1] =
                0.062 +
                power *
                  (0.16 + 1.28 * Math.sin(phase * Math.PI)) *
                  Math.sin(v * 2.25) *
                  (0.96 + 0.11 * Math.sin(14 * p.x + 6 * p.z + t * 9 + v * 3));
              verts[3 * n + 2] = p.z + c * l + s * d;
              coords[2 * n] = 2 + v;
              coords[2 * n + 1] =
                power * (1 - phase * phase) * Math.min(1, 0.27 + age * 13);
            }
          }
        }
        for (let k = 0; k < cols; k++) {
          let a = k / 4 - 1,
            l =
              a *
              (0.88 +
                j * 0.235 +
                Math.max(0, -p.turn * a) * Math.min(7, j * 0.44)),
            v = (i * 48 + j) * cols + k;
          verts[v * 3] = p.x - s * l;
          verts[v * 3 + 1] = 0.031 + 0.088 * (1 - f) * Math.abs(a);
          verts[v * 3 + 2] = p.z + c * l;
          coords[v * 2] = a;
          coords[v * 2 + 1] =
            (1 - f) * Math.min(1, p.speed / 9) * (b.finish ? 0 : 1);
        }
      }
      if (b.finish) continue;
      let count = i === 3 ? [365, 650, 800][tier] : [132, 330, 680][tier];
      for (let k = 0; k < count; k++) {
        let q = (i * 800 + k) * 4,
          life = (seeds[q] + t * 1.48) % 1,
          age = life * (k % 5 === 0 ? 0.71 : 0.22),
          side = k % 2 ? 1 : -1,
          cloud = k % 6 < 2;
        let u = (age - age0) / 0.075,
          j = Math.floor(u),
          p = j < 0 ? tip : b.trail[j],
          o = b.trail[j + 1],
          mix = j < 0 ? age / Math.max(0.001, age0) : u - j;
        let s = Math.sin(p.yaw),
          c = Math.cos(p.yaw),
          load = Math.max(0, -p.turn * side),
          speed = Math.min(1, p.speed / 14);
        let l =
            side *
            (0.62 + age * (4.05 + load * 10) * (0.35 + seeds[q + 2] * 1.7)),
          d = (k % 3 === 0 ? 1.91 : 0.59) - age * (3 + seeds[q + 1] * 5);
        let y =
          0.04 +
          age * speed * (1.43 + seeds[q + 3] * (2.95 + load * 7.9)) -
          (cloud ? 3.6 : 4.9) * age * age;
        if (y < 0.03 || speed < 0.12) continue;
        pos[n * 3] = p.x + (o.x - p.x) * mix - s * l + c * d;
        pos[n * 3 + 1] = y;
        pos[n * 3 + 2] = p.z + (o.z - p.z) * mix + c * l + s * d;
        attr[n * 2] = cloud
          ? 0.205 + life * 0.45
          : 0.014 + seeds[q + 1] * 0.062;
        attr[n * 2 + 1] =
          (1 - life) * (cloud ? 0.32 + load * 0.28 : 1.45) * speed;
        n++;
      }
    }
    dust.setDrawRange(0, n);
    for (let geo of [ribbon, dust])
      for (let a of Object.values(geo.attributes)) a.needsUpdate = true;
  };
}
