// Single-voice square-wave "PC speaker" sound. All melodies are original.
let ac = null, out = null, on = true, cur = [];

// A tiny silent looping WAV. Playing it through an <audio> element inside a tap
// switches iOS into "playback" mode, so the Ring/Silent switch no longer mutes us.
function silentWav() {
  const n = 800, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  let bin = ''; new Uint8Array(buf).forEach((b) => { bin += String.fromCharCode(b); });
  return 'data:audio/wav;base64,' + btoa(bin);
}
let tag = null;

export function unlock() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) { /* older iOS */ }
  try {
    if (!tag) {
      tag = document.createElement('audio');
      tag.src = silentWav(); tag.loop = true; tag.setAttribute('playsinline', ''); tag.volume = 0.01;
    }
    if (tag.paused) tag.play().catch(() => {});
  } catch (e) { /* */ }
  try {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      out = ac.createGain();
      out.gain.value = 0.09;
      out.connect(ac.destination);
    }
    if (ac.state !== 'running') ac.resume();
    const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource();
    s.buffer = b; s.connect(out); s.start(0);
  } catch (e) { /* ignore */ }
}
// iOS only lets audio start from certain gestures, so try on every one until it's running.
if (typeof window !== 'undefined') {
  const kick = () => { unlock(); if (ac && ac.state === 'running' && tag && !tag.paused) ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'].forEach((e) => window.removeEventListener(e, kick, true)); };
  ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'].forEach((e) => window.addEventListener(e, kick, true));
  // Leaving the app (home button, app switcher, lock screen): silence everything.
  let away = false;
  const goAway = () => {
    if (away) return;
    away = true;
    stop();
    try { tag?.pause(); } catch (e) { /* */ }
    try { ac?.suspend(); } catch (e) { /* */ }
    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* */ }
  };
  const comeBack = () => {
    if (!away) return;
    away = false;
    if (!ac) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* */ }
    ac.resume().catch(() => {});
    if (tag && on) tag.play().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? goAway() : comeBack()));
  window.addEventListener('pagehide', goAway);
  window.addEventListener('blur', () => { if (document.hidden) goAway(); });
  window.addEventListener('pageshow', () => { if (!document.hidden) comeBack(); });
  window.addEventListener('focus', comeBack);
}
export const setOn = (v) => { on = v; if (!v) { stop(); try { tag?.pause(); } catch (e) { /* */ } } };
export const isOn = () => on;

const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function freq(n) {
  const m = n.match(/^([A-G]#?)(\d)$/);
  return 440 * Math.pow(2, ((+m[2] + 1) * 12 + N[m[1]] - 69) / 12);
}
export function stop() { cur.forEach((o) => { try { o.stop(); } catch (e) { /* */ } }); cur = []; }

function tone(f, t, dur, type = 'square', f2) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.linearRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(1, t);
  g.gain.setValueAtTime(0, t + dur * 0.9);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur);
  cur.push(o);
}

function seq(str, unit) {
  if (!on || !ac) return;
  stop();
  let t = ac.currentTime + 0.03;
  for (const tok of str.trim().split(/\s+/)) {
    const [n, d] = tok.split(':');
    const dur = (+d || 1) * unit;
    if (n !== 'R') tone(freq(n), t, dur);
    t += dur;
  }
}

const THEME = 'D4:2 F4:1 A4:1 D5:2 C5:1 A4:1 A#4:2 A4:1 G4:1 A4:4 F4:2 G4:1 A4:1 A#4:2 A4:1 G4:1 F4:2 E4:2 D4:4 ' +
  'A4:2 C5:1 D5:1 E5:2 F5:1 E5:1 D5:2 C5:1 A#4:1 A4:4 G4:2 A4:1 A#4:1 A4:2 G4:1 F4:1 E4:2 C#4:2 D4:6';

export function sfx(name) {
  if (!on || !ac) return;
  if (ac.state !== 'running') ac.resume().catch(() => {});
  switch (name) {
    case 'theme': return seq(THEME, 0.15);
    case 'get': return seq('C5 E5 G5 C6:3', 0.06);
    case 'score': return seq('G5 C6:2', 0.07);
    case 'death': return seq('A4:2 G#4:2 G4:2 F#4:2 F4:6 R:2 D4:2 D3:8', 0.12);
    case 'victory': return seq('D5 D5 D5 A5:3 F5 G5 A5:2 D6:6 R:2 A5 F5 D5 A4 D5:8', 0.13);
    case 'door': stop(); return tone(110, ac.currentTime, 0.7, 'square', 40);
    case 'horn': return seq('D5:3 A5:3 D6:8', 0.11);
    case 'growl': stop(); return tone(80, ac.currentTime, 0.5, 'sawtooth', 55);
    case 'bump': stop(); return tone(60, ac.currentTime, 0.05);
    default: return undefined;
  }
}
