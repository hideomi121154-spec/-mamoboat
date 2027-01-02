let ac,
  vol,
  osc,
  wind,
  audio = false;

function startAudio() {
  if (!audio || ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    vol = ac.createGain();
    vol.gain.value = 0;
    vol.connect(ac.destination);
    const low = ac.createBiquadFilter();
    low.frequency.value = 330;
    low.connect(vol);
    osc = [1, 1.016, 2.01].map(() => {
      let o = ac.createOscillator();
      o.type = "sawtooth";
      o.connect(low);
      o.start();
      return o;
    });
    let buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate),
      a = buf.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    let src = ac.createBufferSource();
    wind = ac.createGain();
    src.buffer = buf;
    src.loop = true;
    src.connect(wind);
    wind.connect(vol);
    src.start();
  } catch {
    audio = false;
  }
}
export function sound(on) {
  audio = on;
  if (on) {
    startAudio();
    ac?.resume().catch(() => {});
  } else silence();
  return audio;
}
export function silence() {
  if (vol) vol.gain.setTargetAtTime(0, ac.currentTime, 0.05);
}
export function motor(r) {
  if (!audio || !vol || !wind) return;
  let p = r.p,
    t = ac.currentTime;
  vol.gain.setTargetAtTime(!p.finish && !p.crash ? 0.054 : 0, t, 0.07);
  osc.forEach((o, j) =>
    o.frequency.setTargetAtTime(
      (34 + p.v * 3 + p.gas * 13 + Math.sin(r.t * 22) * 1.45) *
        [1, 1.016, 2.01][j],
      t,
      0.043,
    ),
  );
  wind.gain.setTargetAtTime(
    p.v * 0.012 + Math.abs(p.r) * 0.18 + p.hit,
    t,
    0.045,
  );
}
