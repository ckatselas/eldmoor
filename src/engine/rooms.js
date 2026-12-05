import { W, H, rng } from './gfx.js';
import { KING, WOMAN, BEAR, LANTERN, BOTTLE, EAGLE } from './sprites.js';

// ---------- helpers ----------
const inR = (x, y, rx, ry, rw, rh) => x >= rx && x < rx + rw && y >= ry && y < ry + rh;
const inE = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const is = (v, o, verbs, nouns) => verbs.includes(v) && nouns.includes(o);

function sky(b, h) { b.rect(0, 0, W, h, 9); }
function cloud(b, x, y, s = 1) {
  b.ellipse(x, y, 10 * s, 3 * s, 15); b.ellipse(x - 7 * s, y + 1, 6 * s, 2 * s, 15); b.ellipse(x + 8 * s, y + 1, 6 * s, 2 * s, 15);
  b.hline(x - 12 * s, x + 13 * s, y + 3 * s, [15, 9]);
}
function ground(b, y, c = 2, spk = 10, seed = 1, n = 300) { b.rect(0, y, W, H - y, c); b.speckle(0, y, W, H - y, spk, n, seed); }
function treeline(b, y, seed) {
  let s = seed;
  for (let x = -4; x < W + 8;) {
    s = (s * 9301 + 49297) % 233280; const r = s / 233280;
    b.ellipse(x, y, 4 + Math.round(r * 4), 5 + Math.round(r * 5), [2, 0]);
    x += 5 + Math.round(r * 6);
  }
  b.rect(0, y, W, 5, [2, 0]);
}
function hills(b, y) { b.poly([0, y, 30, y - 10, 70, y - 4, 110, y - 14, 160, y - 6, 160, y + 4, 0, y + 4], [2, 3]); }
function flowers(b, y, seed) { b.speckle(0, y, W, H - y, 14, 40, seed); b.speckle(0, y, W, H - y, 13, 30, seed + 7); b.speckle(0, y, W, H - y, 15, 30, seed + 3); }
function stoneLines(b, x, y, w, h) {
  for (let j = y + 4, row = 0; j < y + h; j += 5, row++) {
    b.hline(x, x + w - 1, j, 8);
    for (let i = x + (row % 2) * 4 + 2; i < x + w; i += 8) b.rect(i, j - 4, 1, 4, 8);
  }
}



// ---------- one continuous world ----------
// Backdrop features are placed by WORLD x (column * 160 + x) so skylines, hills, trees,
// clouds and mountains carry straight across screen edges.
const TILE = 160;
const wx0 = (room) => (room.at ? room.at[0] * TILE : 0);
const hash = (k, s = 0) => {
  let t = Math.imul((k | 0) ^ Math.imul(s + 1, 0x9E3779B1), 0x85EBCA6B); t ^= t >>> 13;
  t = Math.imul(t, 0xC2B2AE35); t ^= t >>> 16; return (t >>> 0) / 4294967296;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function skyW(b, room, c = 9) {
  b.rect(0, 0, W, 48, c);
  const o = wx0(room) + (room.at ? room.at[1] * 37 : 0);
  for (let k = Math.floor((o - 60) / 90); k <= Math.floor((o + W + 60) / 90); k++) {
    const cx = Math.round(k * 90 + hash(k, 1) * 50 - o), cy = 7 + Math.floor(hash(k, 2) * 16);
    cloud(b, cx, cy, 0.6 + hash(k, 3) * 0.5);
  }
}
const hillY = (w) => Math.round(35 + 3 * Math.sin(w / 37) + 2 * Math.sin(w / 13 + 1));
function hillsW(b, room, x1 = 0, x2 = W) {
  const o = wx0(room);
  for (let x = Math.max(0, x1); x < Math.min(W, x2); x++) { const h = hillY(o + x); b.rect(x, h, 1, 46 - h, [2, 3]); }
}
// round deciduous treeline; dens(worldX) 0..1 thins it out
function treesW(b, room, x1 = -12, x2 = W + 12, dens = () => 1) {
  const o = wx0(room);
  for (let k = Math.floor((o + x1) / 6) - 2; k <= Math.ceil((o + x2) / 6) + 2; k++) {
    const w = k * 6 + Math.floor(hash(k, 4) * 4), x = w - o;
    if (x < x1 || x > x2 || hash(k, 6) > dens(w)) continue;
    const r = hash(k, 5);
    b.ellipse(x, 44 - Math.round(r * 2), 4 + Math.round(r * 4), 4 + Math.round(r * 4), [2, 0]);
  }
  for (let x = Math.max(0, x1); x < Math.min(W, x2); x++) {
    if (hash(Math.floor((o + x) / 3), 7) < dens(o + x)) b.rect(x, 44, 1, 4, [2, 0]);
  }
}
// pointed pine wall used around the Pinewood
const pineDens = (w) => 0.75 * clamp01((w - 120) / 50) * clamp01((330 - w) / 50);
function pinesW(b, room) {
  const o = wx0(room);
  for (let k = Math.floor(o / 4) - 4; k <= Math.ceil((o + W) / 4) + 4; k++) {
    const w = k * 4 + Math.floor(hash(k, 8) * 3), x = w - o;
    if (hash(k, 9) > pineDens(w)) continue;
    const h = 14 + Math.floor(hash(k, 10) * 14), hw = 3 + Math.floor(hash(k, 11) * 3);
    b.poly([x, 49 - h, x - hw, 50, x + hw, 50], 2);
    b.poly([x, 49 - h, x, 50, x + hw, 50], [2, 0]);
  }
}
const mtnH = (w) => Math.max(0, 1 - w / 290) ** 0.8 * (36 + 9 * Math.sin(w / 23) + 6 * Math.sin(w / 9 + 2));
function mountainsW(b, room) {
  const o = wx0(room);
  for (let x = 0; x < W; x++) {
    const w = o + x, h = mtnH(w);
    if (h < 1) continue;
    const top = Math.round(48 - h), lit = mtnH(w + 1) > mtnH(w - 1);
    b.rect(x, top, 1, 48 - top, lit ? [7, 8] : 8);
    if (h > 37) b.rect(x, top, 1, Math.round((h - 37) * 0.8) + 1, 15);
  }
}
function groundW(b, c = 2, spk = 10, seed = 1, n = 320) { b.rect(0, 48, W, H - 48, c); b.speckle(0, 48, W, H - 48, spk, n, seed); }
// fade this screen's ground into the neighbour's ground over the last 30 pixels of an edge
function blendEdge(b, side, isMine, theirs, seed) {
  const r = rng(seed);
  for (let y = 48; y < H; y++) for (let i = 0; i < 30; i++) {
    const x = side === 'e' ? W - 1 - i : i;
    if (isMine(b.get(x, y)) && r() < (1 - i / 30) * 0.9) b.px(x, y, theirs(r));
  }
}
const grassPx = (r) => (r() < 0.06 ? 10 : 2);
function road(b, pts, w = 7) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], n = Math.ceil(Math.hypot(x2 - x1, (y2 - y1) * 2));
    for (let t = 0; t <= n; t++) b.ellipse(Math.round(x1 + (x2 - x1) * t / n), Math.round(y1 + (y2 - y1) * t / n), w, Math.max(2, Math.round(w * 0.5)), [6, 14]);
  }
}

// ---------- impassable screen edges ----------
// walls: { w: [style, topY], e: [...], s: [style] } — drawn over the background and blocked by the engine.
export const EDGE = { w: 9, e: W - 10, s: H - 13 };
export function drawWalls(b, room) {
  const walls = room.walls || {};
  for (const [side, [style, top = 0]] of Object.entries(walls)) {
    const r = rng(side.charCodeAt(0) * 97 + room.id.length * 13);
    const along = side === 's' ? [] : [];
    if (side === 's') for (let x = -2; x < W + 6; x += 6 + Math.floor(r() * 4)) along.push([x, H - 5 - Math.floor(r() * 4)]);
    else for (let y = top; y < H + 6; y += 5 + Math.floor(r() * 4)) along.push([side === 'w' ? 3 + Math.floor(r() * 3) : W - 4 - Math.floor(r() * 3), y]);
    if (style === 'wall') {
      const x0 = side === 'w' ? 0 : W - 8;
      b.rect(x0, top, 8, H - top, 7); stoneLines(b, x0, top, 8, H - top);
      b.rect(side === 'w' ? 7 : W - 8, top, 1, H - top, 8);
      continue;
    }
    for (const [x, y] of along) {
      const rx = 5 + Math.floor(r() * 3), ry = 4 + Math.floor(r() * 3);
      if (style === 'hedge') {
        b.ellipse(x, y, rx + 1, ry + 1, 0); b.ellipse(x, y, rx, ry, [2, 0]); b.ellipse(x - 1, y - 2, rx - 3, ry - 2, 2);
        b.px(x - 2, y - 3, 10); b.px(x + 2, y - 1, 10);
      } else if (style === 'rocks') {
        b.ellipse(x, y, rx + 1, ry + 1, 0); b.ellipse(x, y, rx, ry, 8); b.ellipse(x - 1, y - 1, rx - 2, ry - 2, [7, 8]); b.px(x - 2, y - ry + 1, 15);
      } else if (style === 'thicket') {
        b.ellipse(x, y, rx, ry, [6, 0]);
        for (let k = -rx; k <= rx; k += 2) { const h = 6 + Math.floor(r() * 7); b.line(x + k, y, x + k + (r() < 0.5 ? -1 : 1), y - h, k % 4 ? 2 : 6); b.px(x + k, y - h - 1, 6); }
      }
    }
  }
}
export function wallBlocks(room, x, y) {
  const w = room.walls;
  if (!w) return false;
  return (w.w && x < EDGE.w) || (w.e && x > EDGE.e) || (w.s && y > EDGE.s);
}

// ---------- props (depth-sorted scenery) ----------
function oak(x, y, s = 1, opts = {}) {
  return {
    y, foot: [x - 3, y - 3, 7, 4],
    draw(b) {
      const th = Math.round(16 * s), cy = y - th - Math.round(7 * s);
      b.rect(x - 2, y - th, 5, th, 6); b.rect(x + 1, y - th, 1, th, [6, 0]);
      b.px(x - 3, y, 6); b.px(x + 3, y, 6);
      const R = (v) => Math.round(v * s);
      b.ellipse(x, cy, R(13), R(10), 0);
      b.ellipse(x - R(8), cy + R(4), R(8), R(6), 0);
      b.ellipse(x + R(8), cy + R(4), R(8), R(6), 0);
      b.ellipse(x, cy, R(12), R(9), [2, 0]);
      b.ellipse(x - R(8), cy + R(4), R(7), R(5), [2, 0]);
      b.ellipse(x + R(8), cy + R(4), R(7), R(5), [2, 0]);
      b.ellipse(x - R(2), cy - R(1), R(9), R(6), 2);
      b.ellipse(x - R(4), cy - R(4), R(5), R(3), [2, 10]);
      if (opts.apples) [[-6, -2], [5, -4], [-2, 4], [8, 3], [-9, 5], [2, -6], [10, -1]].forEach(([dx, dy]) => {
        b.px(x + dx * s, cy + dy * s, 12); b.px(x + dx * s + 1, cy + dy * s, 4);
      });
    },
  };
}
function pine(x, y, h = 30) {
  const k = h / 30;
  return {
    y, foot: [x - 2, y - 3, 5, 4],
    draw(b) {
      b.rect(x - 1, y - 4, 3, 5, 6);
      [[0, 0.5, 8], [0.25, 0.75, 6], [0.5, 1, 4]].forEach(([bb, ap, hw]) => {
        const by = y - 4 - h * bb, ay = y - 4 - h * ap, w = hw * k;
        b.poly([x, ay, x - w, by, x + w, by], 2);
        b.poly([x, ay, x, by, x + w, by], [2, 0]);
      });
    },
  };
}
function rock(x, y, rx, ry) {
  return {
    y, foot: [x - rx, y - ry, rx * 2, ry + 1],
    draw(b) { b.ellipse(x, y - ry, rx, ry, 8); b.ellipse(x - 1, y - ry - 1, rx - 2, Math.max(1, ry - 2), [7, 8]); b.hline(x - rx + 1, x + rx - 1, y, 0); },
  };
}
function standing(x, y) {
  return {
    y, foot: [x - 3, y - 2, 7, 3],
    draw(b) { b.rect(x - 3, y - 15, 7, 16, 8); b.rect(x - 2, y - 17, 5, 2, 8); b.rect(x - 2, y - 15, 3, 14, 7); b.px(x, y - 10, 3); b.px(x - 1, y - 7, 3); b.px(x, y - 4, 3); },
  };
}
const spriteProp = (spr, x, y, foot) => ({ y, foot, draw: (b) => b.sprite(spr, x, y) });
// A star-shaped twinkle that flares up every ~1.5 s, then fades.
function sparkle(b, x, y, t) {
  const ph = (t + x * 7) % 90;
  if (ph >= 18) { if ((t >> 3) % 4 === 0) b.px(x, y - 1, 15); return; }
  const len = ph < 9 ? Math.ceil(ph / 3) : Math.ceil((18 - ph) / 3);
  b.px(x, y, 15);
  for (let i = 1; i <= len + 1; i++) { const c = i <= len ? 15 : 14; b.px(x - i, y, c); b.px(x + i, y, c); b.px(x, y - i, c); b.px(x, y + i, c); }
  if (len >= 2) { b.px(x - 1, y - 1, 14); b.px(x + 1, y - 1, 14); b.px(x - 1, y + 1, 14); b.px(x + 1, y + 1, 14); }
}
// A visible gold coin lying on the ground, with a twinkle.
const glint = (b, x, y, t) => {
  b.hline(x - 1, x + 1, y, 14); b.hline(x - 1, x + 1, y + 1, 6); b.px(x - 1, y, 15);
  sparkle(b, x, y - 1, t);
};

// ---------- the realm ----------
export const ROOMS = {
  throne: {
    name: 'Throne Room', walls: { w: ['wall', 64], e: ['wall', 64] }, horizon: 72, exits: { s: ['gate', 80, 100] },
    desc: () => 'You stand in the great hall of Castle Eldmoor. Faded banners hang between tall stone pillars, and old King Oswin sits upon his worn oak throne.',
    draw(b) {
      b.rect(0, 0, W, 70, 8); stoneLines(b, 0, 0, W, 70);
      b.rect(0, 70, W, H - 70, [7, 8]);
      for (let y = 74; y < H; y += 8) b.hline(0, W - 1, y, 8);
      [14, 136].forEach((x) => { b.rect(x, 0, 10, 72, 7); b.rect(x + 7, 0, 2, 72, 8); b.rect(x - 2, 68, 14, 5, 7); });
      [[38, 8], [112, 8]].forEach(([x, y]) => { b.rect(x, y, 10, 26, 4); b.poly([x, y + 26, x + 5, y + 31, x + 10, y + 26], 4); b.ellipse(x + 5, y + 12, 2, 3, 14); });
      [[30, 14], [124, 14]].forEach(([x, y]) => { b.rect(x, y, 4, 14, 1); b.ellipse(x + 2, y, 2, 2, 1); });
      b.rect(54, 56, 52, 14, 7); b.rect(54, 56, 52, 1, 15); b.rect(58, 62, 44, 1, 8);
      b.poly([70, 70, 90, 70, 106, 168, 54, 168], 4); b.line(70, 70, 54, 167, 14); b.line(90, 70, 106, 167, 14);
      b.rect(69, 26, 22, 34, 6); b.rect(72, 30, 16, 22, 4); b.rect(69, 22, 3, 4, 14); b.rect(88, 22, 3, 4, 14); b.rect(78, 20, 4, 6, 14);
    },
    props: () => [spriteProp(KING, 80, 58, [60, 52, 40, 20])],
    hotspots: () => [{ n: 'king', r: [70, 22, 20, 40], at: [80, 80] }, { n: 'throne', r: [68, 18, 24, 44] }, { n: 'banner', r: [36, 6, 14, 30] }, { n: 'banner', r: [110, 6, 14, 30] }],
    look: {
      king: 'King Oswin is old and tired, but his eyes are still sharp. He wears a simple gold crown and a red robe trimmed with ermine.',
      throne: 'An oak throne, polished smooth by generations of royal sitting.',
      banner: 'Red banners bearing the golden sun of Eldmoor. Moths have been at them.',
      carpet: 'A long red carpet, worn thin down the middle.',
    },
    onEnter(c) {
      if (!c.is('intro')) {
        c.set('intro');
        c.say('King Oswin beckons you forward.\n\n"Sir Wren! Thank you for coming. Long ago three relics kept Eldmoor safe: the Warden\'s Lantern, the Silver Horn and the Sunstone."');
        c.say('"Thieves, beasts and time have scattered them across the realm. Without them, our land grows darker each year."\n\n"Find the three relics and bring them home. Any gold you find will help rebuild the realm too. Go now, and be careful!"');
      } else if (c.has('lantern') && c.has('horn') && c.has('sunstone')) {
        c.say('You lay the Warden\'s Lantern, the Silver Horn and the Sunstone before the throne.\n\nThe Lantern blazes, the Horn hums, and the Sunstone floods the hall with golden light.');
        c.say(`King Oswin rises, tears in his eyes. "You have done it, Sir Wren! Eldmoor is whole again."${c.s.coins ? ` He smiles at your ${c.s.coins} gold coin${c.s.coins > 1 ? 's' : ''}. "And the treasury thanks you!"` : ''}`, () => c.win());
      }
    },
    act(v, o, io, c) {
      if (is(v, o, ['talk'], ['king', null])) {
        c.score('talk_king', 1);
        const need = [['lantern', "the Warden's Lantern"], ['horn', 'the Silver Horn'], ['sunstone', 'the Sunstone']].filter(([k]) => !c.has(k)).map((x) => x[1]);
        const tips = [];
        if (!c.has('lantern')) tips.push('The Lantern was carried off by thieves who fled toward the Grey Peaks.');
        if (!c.has('horn')) tips.push('The Horn was snatched from the battlements by a great sea eagle. It nests somewhere on the eastern cliffs.');
        if (!c.has('sunstone')) tips.push('The Sunstone was sealed in the crypt of the old chapel. My grandfather said its door answers only to the Silver Horn.');
        c.say(need.length ? `"You still seek ${need.join(', ').replace(/, ([^,]*)$/, ' and $1')}.\n\n${tips.join(' ')}"` : '"You have them all!"');
        return true;
      }
      if (v === 'give' && io === 'king') { c.say('"Keep it for now, Sir Wren. Return when you have all three relics."'); return true; }
      return false;
    },
  },

  gate: {
    at: [1, 1], name: 'Castle Eldmoor', horizon: 0, exits: { w: 'lake', e: 'meadow', s: 'orchard' },
    desc: () => 'Castle Eldmoor rises before you, its grey towers flying the golden sun of the realm. A drawbridge crosses the dark moat to the open gate.',
    draw(b) {
      skyW(b, this); hillsW(b, this); treesW(b, this);
      groundW(b, 2, 10, 11);
      road(b, [[80, 98], [80, 168]], 8); road(b, [[80, 130], [40, 130], [0, 130]], 7); road(b, [[80, 130], [120, 130], [160, 130]], 7);
      b.rect(40, 16, 80, 64, 7); stoneLines(b, 40, 16, 80, 64);
      [28, 114].forEach((x) => { b.rect(x, 4, 18, 76, 7); stoneLines(b, x, 4, 18, 76); for (let i = x; i < x + 18; i += 4) b.rect(i, 0, 2, 4, 7); b.rect(x + 7, 20, 3, 7, 0); });
      for (let i = 40; i < 114; i += 4) b.rect(i, 12, 2, 4, 7);
      [56, 98].forEach((x) => { b.rect(x, 24, 6, 14, 4); b.px(x + 2, 29, 14); b.px(x + 3, 30, 14); });
      b.rect(72, 58, 16, 22, 0); b.ellipse(80, 58, 8, 5, 0);
      for (let i = 73; i < 88; i += 3) b.px(i, 54, 8);
      b.rect(10, 80, 140, 16, 1); b.ellipse(10, 88, 6, 8, 1); b.ellipse(150, 88, 6, 8, 1);
      b.speckle(4, 80, 152, 16, 9, 60, 4);
      b.rect(72, 79, 16, 18, 6); for (let y = 81; y < 97; y += 3) b.hline(72, 87, y, [6, 0]);
      b.line(70, 62, 72, 95, 8); b.line(89, 62, 87, 95, 8);
    },
    anim(b, c, t) { for (let i = 0; i < 6; i++) { const x = (i * 27 + (t >> 3)) % 140 + 10; b.px(x, 82 + (i * 5) % 13, 11); } },
    blocked: (x, y) => (y < 80 && !(x >= 74 && x <= 86)) || y < 60,
    hazard: (x, y) => (y >= 81 && y <= 95 && x >= 6 && x <= 154 && !(x >= 73 && x <= 87) ? 'moat' : null),
    trigger(c) { if (c.s.y <= 77 && c.s.x >= 74 && c.s.x <= 86) c.go('throne', 80, 150); },
    hotspots: () => [{ n: 'castle', r: [26, 0, 108, 56], at: [80, 100] }, { n: 'water', r: [10, 80, 60, 16] }, { n: 'water', r: [90, 80, 60, 16] }, { n: 'bridge', r: [72, 79, 16, 18] }],
    look: {
      castle: 'Home. The walls are strong, but the banners are faded. Inside, the King awaits the return of the relics.',
      water: 'The moat is deep, dark and cold. Best not to fall in.',
      bridge: 'The drawbridge is down. The chains are rusty but hold firm.',
      path: 'A dirt path leads south from the drawbridge toward the royal orchard.',
    },
    act(v, o, io, c) {
      if (v === 'enter' && (o === 'castle' || o === null)) {
        if (c.near(80, 98, 30)) c.go('throne', 80, 150); else c.say('Walk across the drawbridge to enter the castle.');
        return true;
      }
      return false;
    },
  },

  meadow: {
    at: [2, 1], name: 'Stone Circle', horizon: 52, exits: { w: 'gate', e: 'river', n: 'chapel', s: 'crossroads' },
    desc: (c) => `A ring of ancient standing stones sits in a sunny meadow full of wildflowers.${c.is('coin1') ? '' : ' Something glints in the grass to the east.'}`,
    draw(b) {
      skyW(b, this); hillsW(b, this); treesW(b, this);
      groundW(b, 2, 10, 21); flowers(b, 56, 30);
      road(b, [[0, 130], [40, 129], [80, 128]], 7); road(b, [[80, 128], [120, 129], [160, 130]], 7);
      road(b, [[80, 128], [82, 96], [84, 70], [80, 50]], 6); road(b, [[80, 128], [80, 168]], 8);
    },
    anim(b, c, t) { if (!c.is('coin1')) glint(b, 118, 142, t); },
    props: () => [standing(40, 86), standing(62, 90), standing(66, 104), standing(40, 112), standing(16, 104), standing(18, 90)],
    hotspots: (c) => [{ n: 'stones', r: [8, 66, 66, 48], at: [40, 122] }, ...(c.is('coin1') ? [] : [{ n: 'coin', r: [112, 136, 12, 10], at: [118, 144] }])],
    look: {
      stones: (c) => { c.score('runes', 2); return 'Six weathered standing stones. Three of them still bear clear runes. Reading around the circle from the tallest stone you find: first a MOON, then a STAR, and last a SUN.'; },
      runes: (c) => { c.score('runes', 2); return 'Following the circle from the tallest stone: first a MOON, then a STAR, and last a SUN.'; },
      grass: (c) => (c.is('coin1') ? 'Soft grass and wildflowers.' : 'Among the wildflowers to the southeast, something small and golden catches the sun.'),
      coin: (c) => (c.is('coin1') ? 'You already found the coin here.' : 'A gold coin lies half-hidden in the grass.'),
    },
    act(v, o, io, c) {
      if (v === 'get' && o === 'coin' && !c.is('coin1')) return c.coin('coin1', 118, 142, 'You pick a gold coin out of the grass. Someone was careless!');
      if (v === 'push' && o === 'stones') { c.say('The stones have not moved in a thousand years, and they won\'t move for you.'); return true; }
      return false;
    },
  },

  river: {
    at: [3, 1], name: 'River Crossing', walls: { e: ['rocks', 40] }, horizon: 52, exits: { w: 'meadow', n: 'cliff', s: 'beach' },
    desc: (c) => `A swift river springs from the rocks and races east to the sea, crossed by a narrow wooden footbridge. ${c.is('rope') ? 'An old mooring post stands on the north bank.' : 'An old mooring post on the north bank has a coil of rope hanging from it.'}`,
    draw(b, c) {
      skyW(b, this); hillsW(b, this); treesW(b, this);
      groundW(b, 2, 10, 31);
      b.rect(146, 40, 14, 128, 1); b.speckle(146, 40, 14, 128, 9, 40, 3);
      road(b, [[0, 130], [40, 130], [68, 125]], 7); road(b, [[68, 90], [68, 70], [68, 50]], 6);
      b.poly([16, 100, 160, 96, 160, 118, 16, 122], 1); b.ellipse(16, 111, 5, 11, 1);
      b.speckle(10, 97, 150, 24, 9, 90, 7); b.hline(16, 160, 99, [1, 9]);
      [[8, 104, 6, 4], [6, 116, 5, 4], [14, 124, 6, 3], [12, 98, 5, 3]].forEach(([x, y, rx, ry]) => { b.ellipse(x, y, rx + 1, ry + 1, 0); b.ellipse(x, y, rx, ry, 8); b.ellipse(x - 1, y - 1, rx - 2, ry - 2, [7, 8]); });
      for (let x = 92; x < 124; x += 3) { b.line(x, 136, x - 1, 126 + (x % 5), 2); b.px(x - 1, 125 + (x % 5), 6); }
      b.rect(60, 90, 16, 32, 6); for (let y = 92; y < 122; y += 3) b.hline(60, 75, y, [6, 0]);
      b.rect(59, 86, 1, 36, 6); b.rect(76, 86, 1, 36, 6); b.hline(59, 76, 86, 6);
      b.rect(120, 74, 3, 16, 6); b.px(121, 73, 6);
      if (!c.is('rope')) { b.ellipse(126, 86, 4, 2, 14); b.ellipse(126, 86, 2, 1, 6); b.line(122, 78, 124, 84, 14); }
    },
    anim(b, c, t) {
      for (let i = 0; i < 10; i++) { const x = 20 + (i * 17 + (t >> 2)) % 124; b.px(x, 100 + (i * 7) % 16, 15); }
      if (!c.is('coin2')) glint(b, 104, 134, t);
    },
    hazard: (x, y) => { const top = 100 - (x - 16) * 4 / 144, bot = 122 - (x - 16) * 4 / 144; return x >= 18 && y >= top && y <= bot && !(x >= 61 && x <= 75) ? 'river' : null; },
    blocked: (x, y) => y < 52 || inE(x, y, 9, 110, 9, 16) || ((y > 86 && y < 124) && (x === 60 || x === 76)) || inR(x, y, 119, 86, 5, 4),
    hotspots: (c) => [{ n: 'water', r: [0, 94, 58, 26] }, { n: 'bridge', r: [58, 84, 20, 40] }, { n: 'post', r: [118, 70, 8, 20], at: [124, 94] },
      ...(c.is('rope') ? [] : [{ n: 'rope', r: [120, 80, 12, 10], at: [126, 94] }]), { n: 'reeds', r: [88, 120, 40, 18], at: [104, 142] }],
    look: {
      water: 'The river runs fast and cold. Only a fool would try to swim it.',
      bridge: 'A narrow wooden footbridge. It creaks, but it holds.',
      post: (c) => (c.is('rope') ? 'An old mooring post. The ferry it once served is long gone.' : 'An old mooring post. A long coil of hemp rope hangs from it, forgotten.'),
      rope: (c) => (c.is('rope') ? 'You already took the rope.' : 'A good long coil of hemp rope.'),
      reeds: (c) => (c.is('coin2') ? 'Tall green reeds sway by the water.' : 'Tall reeds by the water. Something gold is caught among the stems!'),
    },
    act(v, o, io, c) {
      if (v === 'get' && o === 'rope') {
        if (c.is('rope')) return c.say('There\'s no more rope here.'), true;
        if (!c.near(124, 92, 20)) return c.far(), true;
        c.set('rope'); c.add('rope'); c.score('rope', 2); c.sfx('get'); c.say('You lift the coil of rope off the old post. It\'s long and sturdy.'); return true;
      }
      if (v === 'get' && (o === 'coin' || o === 'reeds') && !c.is('coin2')) return c.coin('coin2', 104, 136, 'You part the reeds and find a gold coin tangled in the stems.');
      return false;
    },
  },

  lake: {
    at: [0, 1], name: 'Mirror Lake', walls: { w: ['hedge', 40] }, horizon: 52, exits: { n: 'mountain', e: 'gate', s: 'swamp' },
    desc: (c) => `A still blue lake reflects the sky like a mirror. A rickety wooden dock juts out over the water.${c.is('rod') ? '' : ' An old fishing rod leans against the dock post.'} Fish rise lazily out in the deep water.`,
    draw(b) {
      skyW(b, this); hillsW(b, this); treesW(b, this);
      groundW(b, 2, 10, 41); flowers(b, 130, 9);
      road(b, [[160, 130], [130, 130]], 7); road(b, [[130, 50], [132, 100], [130, 168]], 6); road(b, [[132, 100], [126, 96]], 4);
      b.ellipse(60, 98, 60, 31, [6, 14]); b.ellipse(60, 98, 56, 28, 1);
      b.ellipse(48, 90, 30, 8, [1, 9]);
      b.rect(96, 92, 30, 6, 6); for (let x = 98; x < 126; x += 3) b.rect(x, 92, 1, 6, [6, 0]);
      b.rect(97, 98, 1, 4, 0); b.rect(108, 98, 1, 3, 0);
    },
    props: (c) => (c.is('rod') ? [] : [{ y: 92, draw(b) { b.line(124, 91, 132, 70, 6); b.line(132, 70, 133, 84, 15); b.rect(122, 86, 3, 6, 6); } }]),
    anim(b, c, t) { for (let i = 0; i < 8; i++) { const x = 20 + (i * 13 + (t >> 4)) % 76; b.px(x, 80 + (i * 9) % 34, 11); } if (!c.is('coin3')) glint(b, 101, 95, t); },
    hazard: (x, y) => (inE(x, y, 60, 98, 53, 25) && !(x >= 96 && y >= 90 && y <= 99) ? 'lake' : null),
    hotspots: (c) => [{ n: 'water', r: [4, 70, 90, 56], at: [100, 95] }, { n: 'dock', r: [94, 90, 34, 10], at: [104, 96] }, ...(c.is('rod') ? [] : [{ n: 'rod', r: [120, 68, 16, 24], at: [128, 98] }]), ...(c.is('coin3') ? [] : [{ n: 'coin', r: [97, 91, 8, 7], at: [104, 96] }])],
    look: {
      water: 'The water is clear near the shore and black in the middle. It looks very deep.',
      dock: (c) => (c.is('coin3') ? 'A rickety old dock. Mind the gaps.' : 'A rickety old dock. Near its end, something gold is wedged between two planks!'),
      rod: (c) => (c.is('rod') ? 'You took the rod.' : 'An old fishing rod with line and a hook, but no bait.'),
      coin: (c) => (c.is('coin3') ? 'Nothing more here.' : 'A gold coin, stuck between the planks of the dock.'),
    },
    act(v, o, io, c) {
      if (v === 'get' && (o === 'coin' || o === 'dock') && !c.is('coin3')) return c.coin('coin3', 102, 95, 'You kneel on the dock and work a gold coin free from between the planks.');
      if (v === 'get' && o === 'rod' && !c.is('rod')) {
        if (!c.near(128, 96, 18)) return c.far(), true;
        c.set('rod'); c.add('rod'); c.score('rod', 2); c.sfx('get'); c.say('You pick up the old fishing rod. The line and hook are fine, but there\'s no bait.'); return true;
      }
      if (v === 'fish' || (v === 'use' && o === 'rod') || (v === 'get' && o === 'fish')) {
        if (!c.has('rod')) return c.say('You\'d need a fishing rod.'), true;
        if (c.has('fish') || c.is('eagle')) return c.say('One fish is plenty.'), true;
        if (!c.near(104, 95, 22)) return c.say('The water by the shore is too shallow. Fish from the end of the dock.'), true;
        if (!c.has('worm')) return c.say('You cast the bare hook into the lake and wait... and wait. Nothing bites. You need some bait.'), true;
        c.remove('worm'); c.add('fish'); c.score('fish', 4); c.sfx('get');
        c.say('You bait the hook with the wriggling sandworm and cast it far out. Almost at once the line jerks! You haul in a fat silver lake trout.'); return true;
      }
      return false;
    },
  },

  mountain: {
    at: [0, 0], name: 'Grey Peaks', walls: { w: ['rocks', 30] }, horizon: 0, wolves: true, exits: { e: 'forest', s: 'lake' },
    desc: () => 'Jagged grey mountains loom over a rocky slope. A dark cave yawns in the mountainside. You hear slow, heavy breathing from inside.',
    draw(b) {
      skyW(b, this); mountainsW(b, this); pinesW(b, this);
      b.ellipse(72, 40, 11, 9, 0); b.rect(61, 40, 23, 9, 0);
      b.line(60, 48, 62, 33, 7); b.line(84, 48, 82, 33, 7);
      b.rect(0, 48, W, H - 48, [6, 8]); b.speckle(0, 48, W, H - 48, 7, 200, 51);
      blendEdge(b, 'e', (c) => c === 6 || c === 8 || c === 7, grassPx, 52);
      road(b, [[72, 50], [96, 80], [118, 104], [160, 108]], 6); road(b, [[118, 104], [130, 140], [130, 168]], 6);
    },
    props: () => [rock(36, 122, 9, 5), rock(28, 80, 5, 3), rock(90, 148, 6, 4), rock(148, 80, 7, 4)],
    blocked: (x, y) => y < 50 && !(x >= 63 && x <= 81 && y >= 42),
    trigger(c) { if (c.s.y < 46 && c.s.x >= 63 && c.s.x <= 81) c.go('cave', 80, 160); },
    hotspots: () => [{ n: 'cave', r: [58, 28, 28, 22], at: [72, 56] }, { n: 'mountain', r: [0, 0, 160, 30] }],
    look: {
      cave: 'A dark cave mouth. Deep, slow snoring drifts out of the darkness.',
      mountain: 'The Grey Peaks. Their tops are white with snow all year.',
      rocks: 'Big grey boulders, tumbled down from the peaks.',
    },
    act(v, o, io, c) {
      if (v === 'enter' && (o === 'cave' || o === null)) { if (c.near(72, 56, 26)) c.go('cave', 80, 160); else c.far(); return true; }
      return false;
    },
  },

  cave: {
    name: 'Bear Cave', horizon: 64, exits: { s: ['mountain', 72, 58] },
    desc: (c) => (c.is('bear') ? `The cave is empty now apart from old bones and a musty smell.${c.has('lantern') ? '' : ' The Warden\'s Lantern glows softly on the floor!'}`
      : 'An enormous brown bear is sleeping deep in the cave, curled around something that glows with a steady golden light.'),
    draw(b) {
      b.clear(0);
      b.poly([0, 0, 160, 0, 160, 168, 140, 168, 130, 120, 140, 70, 120, 40, 80, 30, 40, 40, 20, 70, 30, 120, 20, 168, 0, 168], [6, 0]);
      b.poly([20, 70, 40, 40, 80, 30, 120, 40, 140, 70, 130, 64, 80, 52, 30, 64], 8);
      b.poly([30, 64, 80, 52, 130, 64, 140, 70, 130, 120, 140, 168, 20, 168, 30, 120, 20, 70], [8, 0]);
      b.speckle(30, 70, 100, 98, 7, 50, 61);
      [[40, 130], [118, 140], [60, 90]].forEach(([x, y]) => { b.line(x, y, x + 5, y - 1, 15); b.px(x - 1, y - 1, 15); b.px(x + 6, y - 2, 15); });
    },
    anim(b, c, t) {
      if (!c.is('bear')) { const k = (t >> 5) % 3; b.px(110 + k * 3, 82 - k * 4, 15); b.hline(110 + k * 3, 112 + k * 3, 82 - k * 4, 15); b.hline(110 + k * 3, 112 + k * 3, 84 - k * 4, 15); b.px(111 + k * 3, 83 - k * 4, 15); }
    },
    props: (c) => {
      const p = [];
      if (!c.has('lantern')) p.push({ y: 100, draw: (b) => b.sprite(LANTERN, 104, 100) });
      if (!c.is('bear')) p.push(spriteProp(BEAR, 96, 104, [86, 96, 20, 9]));
      return p;
    },
    blocked: (x, y) => y < 64 || x < 30 || x > 132,
    hazard: (x, y, c) => (!c.is('bear') && Math.hypot(x - 96, (y - 100) * 0.7) < 17 ? 'bear' : null),
    hotspots: (c) => [...(c.is('bear') ? [] : [{ n: 'bear', r: [84, 90, 24, 16] }]), ...(c.has('lantern') ? [] : [{ n: 'lantern', r: [100, 92, 10, 10], at: [104, 110] }])],
    look: {
      bear: (c) => (c.is('bear') ? 'The bear is gone.' : 'A huge brown bear, fast asleep. Its claws are as long as your fingers. Under its great paw, something glows golden.'),
      lantern: (c) => (c.is('bear') ? 'The Warden\'s Lantern! Its flame burns without oil and never flickers.' : 'The glowing object is pinned under the bear\'s paw. It looks like a lantern!'),
      cave: 'Old bones, damp stone and the smell of bear.',
    },
    act(v, o, io, c) {
      if ((v === 'give' && io === 'bear') || (v === 'throw' && io === 'bear')) {
        if (c.is('bear')) return c.say('The bear is gone.'), true;
        if (o === 'honey' && c.has('honey')) {
          c.remove('honey'); c.set('bear'); c.score('bear', 6); c.sfx('score');
          c.say('You set the jar of honey down and nudge it toward the bear. Its nose twitches... It opens one eye, sniffs, and grabs the jar.\n\nHumming happily, the bear shuffles out of the cave with its prize, leaving the glowing lantern behind!');
        } else if (o === 'apple' && c.has('apple')) c.say('The bear twitches its nose at the apple, but goes on snoring. It has a sweeter tooth than that.');
        else if (o && c.has(o)) c.say('The bear doesn\'t stir. That won\'t interest it.');
        else c.say('You don\'t have that.');
        return true;
      }
      if (v === 'get' && o === 'lantern') {
        if (!c.is('bear')) { c.say('You reach for the lantern...'); c.die('bear'); return true; }
        if (c.has('lantern')) return false;
        if (!c.near(104, 104, 18)) return c.far(), true;
        c.add('lantern'); c.score('lantern', 10); c.sfx('get'); c.say('You pick up the Warden\'s Lantern! Its flame is warm and steady. One relic found!'); return true;
      }
      if (['attack', 'wake', 'talk'].includes(v) && o === 'bear' && !c.is('bear')) { c.die('bear'); return true; }
      return false;
    },
  },

  forest: {
    at: [1, 0], name: 'Pinewood', walls: { s: ['hedge'] }, horizon: 0, wolves: true, exits: { w: 'mountain', e: 'chapel' },
    desc: (c) => `Tall pines crowd close around a winding path. In a great oak, bees buzz around a fat wild beehive.${c.has('honey') || c.is('bear') ? '' : ' It smells of honey.'}`,
    draw(b) {
      skyW(b, this); mountainsW(b, this); treesW(b, this, -12, W + 12, (w) => clamp01((w - 270) / 50)); pinesW(b, this);
      groundW(b, 2, 6, 71, 250);
      road(b, [[0, 108], [50, 104], [100, 112], [160, 108]], 7);
    },
    anim(b, c, t) { for (let i = 0; i < 5; i++) { const a = t / 9 + i * 1.3; b.px(113 + Math.cos(a) * 6, 66 + Math.sin(a * 1.7) * 5, i % 2 ? 0 : 14); } },
    props: () => [
      pine(14, 80, 34), pine(42, 66, 26), pine(60, 76, 30), pine(140, 88, 36), pine(134, 146, 40), pine(18, 140, 40), pine(64, 150, 32), pine(96, 148, 28),
      { ...oak(104, 98, 1.2), draw(b) { oak(104, 98, 1.2).draw(b); b.line(110, 56, 113, 61, 6); b.ellipse(113, 66, 3, 5, 14); b.hline(110, 116, 64, 6); b.hline(110, 116, 68, 6); b.px(113, 70, 0); } },
    ],
    blocked: (x, y) => y < 54,
    hotspots: () => [{ n: 'hive', r: [107, 58, 13, 14], at: [108, 102] }, { n: 'tree', r: [88, 60, 34, 40] }],
    look: {
      hive: 'A big wild beehive hangs from a branch of the oak. Golden honey oozes from a crack in it. The bees seem lazy in the warm sun.',
      tree: 'Tall pines, and one great old oak with a beehive in its branches.',
      path: 'A narrow path winds east and west through the trees.',
    },
    act(v, o, io, c) {
      if (['get', 'use', 'open'].includes(v) && ['honey', 'hive', 'jar'].includes(o)) {
        if (o === 'jar' && io && io !== 'hive' && io !== 'honey') return false;
        if (c.has('honey') || c.is('bear')) return c.say('You\'ve taken all the honey you need. Best leave the bees in peace.'), true;
        if (!c.near(108, 100, 22)) return c.far(), true;
        if (!c.has('jar')) { c.say('Honey oozes from the hive, sticky and golden. You\'d need something to carry it in.'); return true; }
        c.remove('jar'); c.add('honey'); c.score('honey', 4); c.sfx('get');
        c.say('Moving slowly so you don\'t upset the bees, you scoop golden honey into the clay jar and cork it.'); return true;
      }
      if (v === 'climb' && o === 'tree') { c.say('The branches are full of bees. You think better of it.'); return true; }
      return false;
    },
  },

  chapel: {
    at: [2, 0], name: 'Ruined Chapel', horizon: 0, exits: { w: 'forest', e: 'cliff', s: 'meadow' },
    desc: (c) => (c.is('door') ? 'The ruined chapel\'s stone door has sunk into the ground. Steps lead down into a black crypt beyond.'
      : 'The roofless ruins of an old chapel. A great stone slab blocks the doorway. A horn is carved into it.'),
    draw(b, c) {
      skyW(b, this); hillsW(b, this); treesW(b, this, -12, W + 12, (w) => clamp01((w - 270) / 50)); pinesW(b, this);
      groundW(b, 2, 10, 81);
      road(b, [[0, 108], [40, 104], [80, 94]], 7); road(b, [[80, 82], [80, 168]], 8); road(b, [[80, 104], [120, 106], [160, 108]], 7);
      b.poly([28, 78, 28, 34, 40, 28, 52, 36, 62, 22, 72, 26, 80, 14, 88, 26, 100, 20, 112, 34, 122, 26, 132, 36, 132, 78], 7);
      for (let i = 0; i < 160; i++) { const x = 28 + ((i * 37) % 104), y = 14 + ((i * 53) % 64); if (b.get(x, y) === 7) b.px(x, y, 8); }
      stoneLines(b, 28, 38, 104, 40);
      [[30, 40], [52, 38], [70, 30], [96, 26], [118, 36]].forEach(([x, y]) => b.hline(x, x + 6, y, 8));
      b.line(28, 34, 28, 78, 8); b.line(131, 36, 131, 78, 8);
      [[34, 74], [124, 72], [60, 40]].forEach(([x, y]) => { b.px(x, y, 2); b.px(x + 1, y, 10); b.px(x, y - 1, 2); });
      [[42, 44], [110, 44]].forEach(([x, y]) => { b.rect(x, y, 8, 14, 9); b.ellipse(x + 4, y, 4, 3, 9); });
      b.rect(70, 46, 20, 32, 8); b.ellipse(80, 46, 10, 7, 8);
      if (!c.is('door')) {
        b.rect(72, 46, 16, 32, 7); b.ellipse(80, 46, 8, 6, 7); b.rect(72, 46, 16, 1, 8);
        b.line(75, 60, 83, 56, 14); b.line(83, 56, 85, 53, 14); b.line(75, 61, 84, 57, 14); b.px(74, 60, 14); b.px(74, 61, 14);
      } else {
        b.rect(72, 46, 16, 32, 0); b.ellipse(80, 46, 8, 6, 0); for (let i = 0; i < 4; i++) b.hline(74 + i, 85 - i, 76 - i * 3, 8);
      }
      b.poly([30, 136, 34, 130, 42, 132, 46, 138], 8); b.poly([118, 128, 124, 120, 132, 124, 134, 130], 8);
    },
    anim(b, c, t) {

    },
    props: () => [rock(130, 150, 6, 4)],
    blocked: (x, y, c) => (c.is('door') && x >= 74 && x <= 86 && y >= 74 ? false : y < 80 || (y < 84 && x > 26 && x < 134)),
    trigger(c) { if (c.is('door') && c.s.y < 78 && c.s.x >= 74 && c.s.x <= 86) c.go('crypt', 80, 158); },
    hotspots: (c) => [{ n: 'door', r: [70, 38, 20, 40], at: [80, 88] }, { n: 'chapel', r: [26, 12, 108, 66] }],
    look: {
      door: (c) => (c.is('door') ? 'The stone slab has sunk into the earth. Worn steps lead down into the darkness of a crypt.' : 'A massive stone slab with no handle or keyhole. Above a carved horn are the words:\n"LET THE SILVER VOICE BE HEARD, AND I SHALL YIELD."'),
      chapel: 'Moss covers the broken walls. Long ago, the keepers of the Sunstone prayed here.',

    },
    act(v, o, io, c) {
      if (v === 'blow' && o === 'horn' && c.has('horn')) {
        if (c.is('door')) return c.say('The horn rings out across the ruins.'), true;
        c.sfx('horn'); c.set('door'); c.score('door', 4);
        c.say('You raise the Silver Horn and blow. A clear, bright note rings through the ruins...\n\nThe carved horn on the stone door glows. With a deep grinding rumble, the great slab sinks into the earth! Worn steps lead down into a pitch-black crypt.', () => c.sfx('door'));
        return true;
      }
      if (['open', 'push'].includes(v) && o === 'door') { c.say(c.is('door') ? 'It\'s already open.' : 'You push with all your strength. The slab doesn\'t move a hair. The carving seems to be a clue.'); return true; }
      if (v === 'enter' && ['door', 'chapel', 'crypt', null].includes(o)) {
        if (!c.is('door')) return c.say('The stone door is sealed shut.'), true;
        if (!c.near(80, 86, 26)) return c.far(), true;
        c.go('crypt', 80, 158); return true;
      }
      return false;
    },
  },

  crypt: {
    name: 'Crypt', horizon: 60, exits: { s: ['chapel', 80, 88] },
    desc: (c) => (!c.has('lantern') ? 'It is pitch black. You can\'t see a thing, and the air smells of old stone and older bones. Going further without a light would be very foolish.'
      : `By the steady glow of the Warden's Lantern you see a vaulted crypt lined with old tombs. On the far wall three runes are carved into stone blocks: a SUN, a MOON and a STAR.${c.is('altar') ? (c.has('sunstone') ? ' The altar stands open and empty.' : ' The altar stands open, and the Sunstone blazes upon it!') : ' Before them stands a stone altar with a closed lid. Words are carved along its edge.'}`),
    draw(b, c) {
      b.clear(0);
      if (!c.has('lantern')) { b.poly([66, 168, 94, 168, 88, 150, 72, 150], [8, 0]); return; }
      b.rect(0, 0, W, 64, 8); stoneLines(b, 0, 0, W, 64);
      b.poly([0, 0, 40, 0, 0, 40], 0); b.poly([160, 0, 120, 0, 160, 40], 0);
      b.rect(0, 64, W, H - 64, [8, 0]);
      for (let y = 70; y < H; y += 10) b.hline(0, W - 1, y, 0);
      [[52, 'sun'], [80, 'moon'], [108, 'star']].forEach(([x, rune]) => {
        b.rect(x - 9, 22, 18, 18, 7); b.rect(x - 9, 22, 18, 1, 15); b.rect(x - 9, 39, 18, 1, 0);
        if (rune === 'sun') { b.ellipse(x, 31, 3, 3, 14); for (const [dx, dy] of [[0, -6], [0, 6], [-6, 0], [6, 0], [-4, -4], [4, 4], [-4, 4], [4, -4]]) b.px(x + dx, 31 + dy, 14); }
        if (rune === 'moon') { b.ellipse(x, 31, 5, 5, 15); b.ellipse(x + 3, 30, 4, 4, 7); }
        if (rune === 'star') { b.line(x, 25, x, 37, 11); b.line(x - 6, 31, x + 6, 31, 11); b.line(x - 4, 27, x + 4, 35, 11); b.line(x + 4, 27, x - 4, 35, 11); }
      });
      b.rect(62, 52, 36, 16, 7); b.rect(62, 52, 36, 2, 15); b.rect(64, 66, 32, 2, 8);
      if (c.is('altar')) { b.rect(66, 52, 28, 4, 0); b.rect(88, 46, 12, 4, 7); }
      else b.hline(64, 95, 60, 8);
      [[26, 96], [134, 96], [26, 136], [134, 136]].forEach(([x, y]) => { b.rect(x - 12, y - 6, 24, 10, 7); b.rect(x - 12, y - 6, 24, 1, 15); b.line(x - 2, y - 4, x + 2, y - 4, 8); b.line(x, y - 5, x, y + 1, 8); });
    },
    anim(b, c, t) {
      if (!c.has('lantern')) return;
      if (c.is('altar') && !c.has('sunstone')) { b.ellipse(80, 51, 3, 2, 14); b.px(80, 51, 15); sparkle(b, 80, 50, t); }
      const lit = c.s.flags.seq || '';
      [[52, 'sun'], [80, 'moon'], [108, 'star']].forEach(([x, r]) => { if (lit.split(',').includes(r)) { b.hline(x - 9, x + 8, 42, 14); } });
    },
    props: () => [],
    blocked: (x, y) => y < 70 || (y < 74 && x > 60 && x < 100) || [[26, 96], [134, 96], [26, 136], [134, 136]].some(([tx, ty]) => x > tx - 15 && x < tx + 15 && y > ty - 4 && y < ty + 6),
    hazard: (x, y, c) => (!c.has('lantern') && y < 140 ? 'grave' : null),
    onEnter(c) { if (!c.has('lantern')) c.say('You creep down the worn steps into total darkness. You can\'t see your own hand in front of your face. It would be dangerous to go on without a light.'); else c.score('crypt', 2); },
    hotspots: (c) => (!c.has('lantern') ? [] : [
      { n: 'sun', r: [43, 22, 18, 18], at: [70, 80] }, { n: 'moon', r: [71, 22, 18, 18], at: [80, 80] }, { n: 'star', r: [99, 22, 18, 18], at: [90, 80] },
      ...(c.is('altar') && !c.has('sunstone') ? [{ n: 'sunstone', r: [72, 44, 16, 10], at: [80, 80] }] : []),
      { n: 'altar', r: [60, 50, 40, 20], at: [80, 80] }, { n: 'grave', r: [10, 86, 32, 60] }, { n: 'grave', r: [118, 86, 32, 60] }]),
    look: {
      altar: (c) => (c.is('altar') ? 'The altar lid has slid aside.' : 'A heavy stone altar with a closed lid. Carved along its edge:\n"PRESS THE SIGNS AS THE STONES REMEMBER."'),
      runes: 'Three carved blocks on the wall: a SUN, a MOON and a STAR. They look as if they could be pressed.',
      sun: 'A carved sun with eight rays.', moon: 'A carved crescent moon.', star: 'A carved star.',
      grave: 'Ancient tombs of the Sunstone\'s keepers. Rest well.',
      sunstone: 'The Sunstone! A golden crystal that glows like a captured sunrise.',
    },
    act(v, o, io, c) {
      if (!c.has('lantern') && !['inv', 'help', 'save', 'restore', 'restart', 'score', 'sound'].includes(v)) {
        if (v === 'look') return c.say('It is far too dark to see anything.'), true;
        if (v) return c.say('You fumble around in the dark, but you can\'t see what you\'re doing. You need a light.'), true;
      }
      if (['push', 'use', 'open'].includes(v) && ['sun', 'moon', 'star'].includes(o)) {
        if (c.is('altar')) return c.say('The runes no longer move.'), true;
        if (!c.near(80, 80, 30)) return c.far(), true;
        const seq = (c.s.flags.seq ? c.s.flags.seq.split(',') : []).concat(o), want = ['moon', 'star', 'sun'];
        if (seq.some((r, i) => r !== want[i])) { c.set('seq', ''); c.sfx('bump'); c.say(`The ${o.toUpperCase()} rune sinks with a click... then all the runes grind back into place. That wasn't right.`); return true; }
        if (seq.length < 3) { c.set('seq', seq.join(',')); c.sfx('score'); c.say(`The ${o.toUpperCase()} rune sinks into the wall with a satisfying click and stays down.`); return true; }
        c.set('seq', seq.join(',')); c.set('altar'); c.score('altar', 5); c.sfx('door');
        c.say('The SUN rune sinks into the wall. Deep in the stone, something heavy rolls and clunks. With a long scrape, the lid of the altar slides aside, and golden light fills the crypt. The Sunstone!'); return true;
      }
      if (['open', 'push'].includes(v) && o === 'altar' && !c.is('altar')) { c.say('The lid is far too heavy to shift by hand. The carving on its edge must be a clue.'); return true; }
      if (v === 'get' && o === 'sunstone' && c.is('altar') && !c.has('sunstone')) {
        if (!c.near(80, 80, 24)) return c.far(), true;
        c.add('sunstone'); c.score('sunstone', 9); c.sfx('get'); c.say('You lift the Sunstone from the altar. It\'s warm, like holding a little piece of summer. Another relic found!'); return true;
      }
      return false;
    },
  },

  cliff: {
    at: [3, 0], name: 'Eagle Cliff', horizon: 0, exits: { w: 'chapel', s: 'river' },
    desc: (c) => `Windswept clifftops above the sea. A huge dead oak stands alone, with a nest high in its bare branches.${c.is('eagle') ? '' : ' A huge sea eagle perches on it, glaring down at you.'}${c.has('horn') ? '' : ' Something silver glints in the nest.'}`,
    draw(b, c) {
      skyW(b, this);
      b.rect(92, 42, 68, 126, 1); b.speckle(92, 44, 68, 124, 9, 70, 3); b.hline(92, 159, 42, [9, 1]);
      hillsW(b, this, 0, 96); treesW(b, this, -12, 92);
      b.poly([0, 48, 124, 48, 134, 80, 130, 120, 138, 168, 0, 168], 2);
      b.speckle(0, 50, 130, 118, 10, 220, 91);
      b.poly([124, 48, 134, 80, 130, 120, 138, 168, 144, 168, 138, 120, 142, 80, 130, 48], [6, 8]);
      road(b, [[0, 108], [40, 112], [66, 120]], 6); road(b, [[66, 120], [68, 168]], 6);
      if (c.is('roped')) b.line(64, 46, 64, 106, 14);
    },
    anim(b, c, t) { if (!c.is('eagle')) b.sprite(EAGLE, 72, 27, (t >> 7) % 2 === 1); if (!c.has('horn')) sparkle(b, 66, 26, t); for (let i = 0; i < 4; i++) b.px(138 + ((i * 7 + (t >> 4)) % 22), 64 + i * 22, 15); },
    props: () => [{
      y: 112, foot: [56, 107, 9, 6],
      draw(b) {
        b.poly([56, 112, 58, 40, 64, 34, 66, 112], 6); b.rect(61, 40, 2, 70, [6, 0]);
        b.line(58, 60, 40, 44, 6); b.line(40, 44, 34, 46, 6); b.line(58, 50, 46, 30, 6);
        b.line(64, 46, 84, 40, 6); b.line(84, 40, 90, 32, 6); b.line(63, 36, 72, 30, 6);
        b.ellipse(70, 29, 7, 3, 6); b.hline(64, 76, 28, [6, 14]);
      },
    }],
    blocked: (x, y) => y < 54,
    hazard: (x) => (x >= 128 ? 'cliff' : null),
    hotspots: (c) => [{ n: 'nest', r: [62, 22, 16, 10], at: [64, 116] }, ...(c.is('eagle') ? [] : [{ n: 'eagle', r: [64, 16, 18, 14], at: [64, 118] }]), { n: 'tree', r: [34, 26, 58, 88], at: [64, 116] }, { n: 'cliff', r: [126, 56, 34, 112] }],
    look: {
      tree: (c) => (c.is('roped') ? 'Your rope hangs from a thick branch of the dead oak.' : 'A huge dead oak, bleached grey by the wind. The trunk is smooth, with no low branches to climb.'),
      nest: (c) => (c.has('horn') ? 'An empty eagle\'s nest.' : 'An eagle\'s nest high in the dead oak. Magpie-like, the eagle has collected something silver and shiny.'),
      eagle: (c) => (c.is('eagle') ? 'The eagle is a speck far out over the sea.' : 'A great sea eagle with a hooked yellow beak and talons like daggers. It watches the waves hungrily for fish, and watches you even more closely.'),
      cliff: 'The cliff drops straight down to the rocks and the crashing sea far below. Don\'t go too close!',
      water: 'Far, far below, waves crash against black rocks.',
    },
    act(v, o, io, c) {
      if (v === 'throw' && o === 'rope') {
        if (!c.has('rope')) return c.say('You don\'t have a rope.'), true;
        if (!c.near(64, 114, 24)) return c.far(), true;
        c.remove('rope'); c.set('roped'); c.score('roped', 2); c.sfx('score');
        c.say('You swing the rope and toss it over a thick branch of the dead oak. After two tries it holds. Now you can climb up!'); return true;
      }
      if ((v === 'climb' && ['tree', 'rope', 'nest', null].includes(o)) || (v === 'get' && ['horn', 'nest'].includes(o))) {
        if (c.has('horn')) return c.say('The nest is empty now.'), true;
        if (!c.near(64, 114, 24)) return c.far(), true;
        if (!c.is('roped')) return c.say('The dead trunk is smooth and there are no low branches. You can\'t climb it without help.'), true;
        if (!c.is('eagle')) { c.say('You start up the rope. The eagle shrieks and launches itself at you...'); c.die('eagle'); return true; }
        c.add('horn'); c.score('horn', 10); c.sfx('get');
        c.say('Hand over hand, you climb the rope to the eagle\'s nest. Among the twigs and feathers lies a silver horn engraved with running stags: the Silver Horn of Eldmoor!\n\nYou climb back down with your prize. Another relic found!'); return true;
      }
      if ((v === 'give' || v === 'throw') && o === 'fish' && (!io || ['eagle', 'nest', 'tree'].includes(io))) {
        if (!c.has('fish')) return c.say('You don\'t have a fish.'), true;
        if (!c.near(64, 116, 30)) return c.far(), true;
        c.remove('fish'); c.set('eagle'); c.score('eagle', 4); c.sfx('score');
        c.say('You hurl the trout high into the air. The eagle drops from its perch, snatches the fish in its talons and flaps away far out over the sea to enjoy its meal. The nest is unguarded!'); return true;
      }
      if (v === 'attack' && o === 'eagle' && !c.is('eagle')) { c.die('eagle'); return true; }
      if (v === 'jump') { c.die('cliff'); return true; }
      return false;
    },
  },

  swamp: {
    at: [0, 2], name: 'Murkfen', walls: { w: ['thicket', 88], s: ['thicket'] }, horizon: 52, exits: { n: 'lake', e: 'orchard' },
    desc: () => 'A gloomy fen of bog pools and dead trees. Smoke curls from the chimney of a crooked hut, where an old woman in a purple shawl stands sorting herbs.',
    draw(b) {
      skyW(b, this); for (let x = 0; x < 120; x++) if ((x * 7) % 10 < 10 - x / 12) b.rect(x, 28, 1, 20, [9, 7]); hillsW(b, this); treesW(b, this);
      groundW(b, [2, 6], 3, 101, 150);
      blendEdge(b, 'e', (c) => c === 2 || c === 6 || c === 3, grassPx, 102);
      road(b, [[130, 50], [112, 80], [94, 108], [124, 112], [160, 112]], 6);
      [[110, 134, 20, 7], [36, 146, 16, 5], [56, 72, 14, 4]].forEach(([x, y, rx, ry]) => { b.ellipse(x, y, rx + 2, ry + 1, [2, 0]); b.ellipse(x, y, rx, ry, 3); b.hline(x - rx + 4, x - 2, y - 1, [3, 11]); });
      b.line(142, 48, 144, 20, 8); b.line(143, 30, 152, 24, 8); b.line(143, 36, 134, 30, 8);
      b.rect(10, 54, 40, 32, 6); for (let y = 58; y < 86; y += 6) b.hline(10, 49, y, [6, 0]);
      b.poly([4, 56, 30, 36, 56, 56], [14, 6]); b.hline(4, 56, 56, 6);
      b.rect(40, 36, 5, 12, 8); b.rect(24, 70, 8, 16, 0); b.rect(14, 62, 6, 6, 0); b.px(17, 65, 14);
    },
    anim(b, c, t) { for (let i = 0; i < 4; i++) { const y = 34 - ((t / 4 + i * 6) % 24); b.px(42 + Math.sin(t / 15 + i) * 2, y, 7); } },
    props: () => [spriteProp(WOMAN, 84, 98, [80, 95, 9, 4])],
    hazard: (x, y) => ([[110, 134, 18, 6], [36, 146, 14, 4], [56, 72, 12, 3]].some(([cx, cy, rx, ry]) => inE(x, y, cx, cy, rx, ry)) ? 'bog' : null),
    blocked: (x, y) => y < 52 || inR(x, y, 8, 50, 44, 38),
    hotspots: () => [{ n: 'woman', r: [78, 80, 14, 20], at: [84, 110] }, { n: 'hut', r: [4, 34, 52, 52] }, { n: 'water', r: [90, 126, 40, 16] }],
    look: {
      woman: 'A wrinkled old woman with bright eyes and a purple shawl. She is sorting bundles of strange herbs. She looks a bit hungry.',
      hut: 'A crooked little hut with a sagging straw roof. Smoke rises from the chimney.',
      water: 'Bubbling bog pools. Anything that falls in gets sucked down.',
    },
    act(v, o, io, c) {
      if (v === 'talk' && (o === 'woman' || o === null)) {
        if (!c.near(84, 104, 30)) return c.far(), true;
        c.say(c.is('jar') ? '"Thank you again for that apple, dearie. If you meet any bears, remember: nothing calms a bear like something sweet!"'
          : '"Eh? A knight, out here in the fen?" The old woman squints at you. "I\'m Mother Brisk. I\'d trade you something useful, dearie, but I\'m awful hungry. What I wouldn\'t give for a crisp red apple..."');
        return true;
      }
      if (v === 'give' && io === 'woman') {
        if (!c.near(84, 104, 30)) return c.far(), true;
        if (o === 'apple' && c.has('apple')) {
          c.remove('apple'); c.set('jar'); c.add('jar'); c.score('jar', 4); c.sfx('get');
          c.say('Mother Brisk\'s eyes light up. She crunches into the apple.\n\n"Lovely! Here, dearie, take this." She hands you an empty clay jar. "Just right for honey. Bears go silly for the stuff, you know."'); return true;
        }
        if (c.has(o)) { c.say('"Keep that, dearie. I\'ve no use for it."'); return true; }
        return false;
      }
      if (v === 'enter' && o === 'hut') { c.say('"No visitors inside, dearie! It\'s a terrible mess."'); return true; }
      return false;
    },
  },

  orchard: {
    at: [1, 2], name: 'Royal Orchard', horizon: 52, exits: { n: 'gate', w: 'swamp', e: 'crossroads' },
    desc: (c) => `Neat rows of apple trees, heavy with red fruit.${c.is('apple') ? '' : ' One low branch hangs within easy reach.'}`,
    draw(b) {
      skyW(b, this); hillsW(b, this); treesW(b, this);
      groundW(b, 2, 10, 111); flowers(b, 140, 12);
      road(b, [[80, 48], [80, 150]], 8); road(b, [[0, 112], [80, 112], [160, 112]], 7);
      b.rect(0, 162, W, 6, 2);
      for (let x = 2; x < 160; x += 6) b.rect(x, 150, 2, 13, 6);
      b.rect(0, 153, W, 2, 6); b.rect(0, 158, W, 2, 6);
      b.rect(70, 149, 21, 14, 6); for (let x = 72; x < 90; x += 3) b.rect(x, 151, 1, 11, [6, 0]); b.line(70, 162, 90, 150, 14); b.px(88, 156, 0);
    },
    props: () => [oak(26, 76, 0.9, { apples: true }), oak(56, 84, 0.9, { apples: true }), oak(110, 80, 0.9, { apples: true }), oak(138, 86, 0.9, { apples: true }),
      oak(30, 128, 1, { apples: true }), oak(54, 142, 0.9, { apples: true }), oak(112, 126, 1, { apples: true }), oak(138, 142, 0.9, { apples: true })],
    blocked: (x, y) => y < 52 || y > 148,
    hotspots: () => [[26, 76], [56, 84], [110, 80], [138, 86], [30, 128], [54, 142], [112, 126], [138, 142]].map(([x, y]) => ({ n: 'apple', r: [x - 12, y - 36, 24, 34], at: [x + (x < 80 ? 9 : -9), y + 2] })),
    look: {
      apple: 'Shiny red apples from the royal orchard.',
      fence: 'A wooden fence with a locked gate. The orchard ends here.',
      tree: 'Apple trees, planted by the King\'s grandmother.',
    },
    act(v, o, io, c) {
      if (v === 'get' && (o === 'apple' || o === 'tree')) {
        if (c.has('apple')) return c.say('You already have an apple. Don\'t be greedy.'), true;
        if (c.is('apple')) return c.say('The rest of the apples are too high to reach.'), true;
        const trees = [[26, 76], [56, 84], [110, 80], [138, 86], [30, 128], [54, 142], [112, 126], [138, 142]];
        if (!trees.some(([x, y]) => c.near(x, y, 20))) return c.far(), true;
        c.set('apple'); c.add('apple'); c.score('apple', 3); c.sfx('get'); c.say('You pick a crisp red apple from a low branch.'); return true;
      }
      if (v === 'climb' && o === 'tree') { c.say('The branches are too thin to hold you.'); return true; }
      return false;
    },
  },

  crossroads: {
    at: [2, 2], name: 'Crossroads', walls: { s: ['hedge'] }, horizon: 52, wolves: true, exits: { n: 'meadow', w: 'orchard', e: 'beach' },
    desc: () => 'Dusty roads meet at a weathered signpost. Nearby, a ring of bright red mushrooms grows in the grass.',
    draw(b, c) {
      skyW(b, this); hillsW(b, this); treesW(b, this);
      groundW(b, 2, 10, 121);
      road(b, [[80, 48], [80, 112]], 8); road(b, [[0, 112], [80, 112], [160, 112]], 7);
      const n = c.is('mushroom') ? 7 : 8;
      for (let i = 0; i < n; i++) { const a = i / 8 * Math.PI * 2, x = 40 + Math.cos(a) * 12, y = 140 + Math.sin(a) * 6; b.rect(x, y - 1, 1, 2, 15); b.hline(x - 1, x + 1, y - 2, 4); b.px(x, y - 2, 15); }
    },
    props: () => [{
      y: 96, foot: [94, 94, 4, 3],
      draw(b) { b.rect(95, 68, 2, 29, 6); b.poly([86, 70, 108, 70, 112, 73, 108, 76, 86, 76], 6); b.poly([82, 80, 102, 80, 102, 86, 82, 86, 79, 83], 6); b.hline(88, 106, 73, 14); b.hline(84, 99, 83, 14); },
    }, oak(140, 70, 0.8)],
    hotspots: () => [{ n: 'sign', r: [78, 66, 36, 32], at: [96, 104] }, { n: 'mushroom', r: [24, 128, 32, 18], at: [40, 152] }],
    look: {
      sign: null, mushroom: 'A perfect ring of red mushrooms with white spots. Country folk say never to eat from a fairy ring.',
      path: 'Roads lead north, east and west.',
    },
    act(v, o, io, c) {
      if ((v === 'read' || v === 'look') && o === 'sign') {
        if (!c.near(96, 100, 30)) return c.far(), true;
        c.score('sign', 1);
        c.say('The weathered signpost reads:\n\nNORTH - The Stone Circle\nWEST - The Royal Orchard\nEAST - The Shore\n\nSomeone has scratched underneath: "BEWARE THE WOLVES OF THE NORTHERN WOODS."'); return true;
      }
      if (v === 'get' && o === 'mushroom') {
        if (c.has('mushroom')) return c.say('One is plenty.'), true;
        if (!c.near(40, 144, 22)) return c.far(), true;
        c.set('mushroom'); c.add('mushroom'); c.sfx('get'); c.say('You pick one of the red mushrooms. It smells odd.'); return true;
      }
      if (v === 'eat' && o === 'mushroom' && !c.has('mushroom')) { if (!c.near(40, 144, 22)) return c.far(), true; c.die('mushroom'); return true; }
      return false;
    },
  },

  beach: {
    at: [3, 2], name: 'Grey Shore', walls: { s: ['rocks'] }, horizon: 52, exits: { w: 'crossroads', n: 'river' },
    desc: (c) => `Waves roll onto a sandy shore littered with driftwood.${c.has('bottle') ? '' : ' A green glass bottle lies half-buried in the sand.'} Little coiled worm casts dot the wet sand near the water.`,
    draw(b, c) {
      skyW(b, this);
      b.rect(0, 40, W, 8, [9, 1]); hillsW(b, this, 0, 56); treesW(b, this, -12, 48);
      b.poly([36, 48, 50, 42, 80, 44, 110, 41, 128, 48], [14, 6]);
      b.rect(0, 48, W, H - 48, 14); b.speckle(0, 48, W, H - 48, 6, 200, 131);
      blendEdge(b, 'w', (c) => c === 14 || c === 6, grassPx, 132);
      road(b, [[0, 112], [30, 112]], 7);
      b.poly([136, 48, 160, 48, 160, 168, 122, 168], 1); b.speckle(124, 50, 36, 118, 9, 70, 5);
      b.line(20, 124, 44, 120, 6); b.line(21, 125, 45, 121, 6); b.line(90, 150, 102, 146, 6);
      if (!c.has('bottle')) b.sprite(BOTTLE, 70, 134);
      [[104, 146], [110, 151], [100, 153], [112, 144]].forEach(([x, y]) => { b.hline(x - 1, x + 1, y, 6); b.px(x, y - 1, 6); b.px(x + 1, y - 1, 7); });
    },
    anim(b, c, t) { const k = Math.sin(t / 30) * 2; b.line(135 + k, 48, 121 + k, 168, 15); for (let i = 0; i < 6; i++) b.px(130 + ((i * 11 + (t >> 3)) % 28), 60 + i * 18, 15); },
    props: () => [rock(40, 74, 8, 5), rock(96, 100, 6, 4)],
    hazard: (x, y) => (x > 136 - (y - 48) * 0.12 + 1 ? 'sea' : null),
    hotspots: (c) => [{ n: 'water', r: [126, 48, 34, 120] }, { n: 'worm', r: [96, 140, 20, 16], at: [106, 156] }, ...(c.has('bottle') ? [] : [{ n: 'bottle', r: [64, 126, 12, 10], at: [74, 140] }])],
    look: {
      water: 'Cold grey waves. The current looks strong.',
      bottle: (c) => (c.has('bottle') ? 'A green glass bottle. There\'s a rolled-up note inside.' : 'A green glass bottle, washed up by the tide. There seems to be a note inside!'),
      sand: 'Sand, shells and driftwood. Near the waterline, coiled worm casts show where sandworms are burrowing.',
      worm: 'Little coiled casts in the wet sand. Sandworms are burrowing just underneath. Fish love them.',
    },
    act(v, o, io, c) {
      if (v === 'get' && o === 'bottle' && !c.has('bottle')) {
        if (!c.near(70, 136, 18)) return c.far(), true;
        c.add('bottle'); c.sfx('get'); c.say('You pull the bottle out of the sand. There\'s a rolled-up note inside.'); return true;
      }
      if (['get', 'push'].includes(v) && ['worm', 'sand'].includes(o)) {
        if (c.has('worm') || c.has('fish') || c.is('eagle')) return c.say('You have all the bait you need.'), true;
        if (!c.near(106, 150, 18)) return c.far(), true;
        c.add('worm'); c.score('worm', 2); c.sfx('get'); c.say('You dig your fingers into the wet sand beneath a coiled cast and pull out a long, wriggling sandworm. Perfect bait!'); return true;
      }
      return false;
    },
  },
};

for (const [id, r] of Object.entries(ROOMS)) r.id = id;

export const ITEMS = {
  apple: ['an apple', 'A crisp red apple from the royal orchard.'],
  jar: ['an empty clay jar', 'An empty clay jar with a cork stopper.'],
  honey: ['a jar of honey', 'A clay jar full of golden wild honey.'],
  lantern: ["the Warden's Lantern", "The Warden's Lantern. Its flame burns without oil and never flickers."],
  rope: ['a coil of rope', 'A long coil of sturdy hemp rope.'],
  horn: ['the Silver Horn', 'The Silver Horn of Eldmoor, engraved with running stags.'],
  sunstone: ['the Sunstone', 'The Sunstone: a warm golden crystal that glows like a captured sunrise.'],
  rod: ['a fishing rod', 'An old fishing rod with line and a hook.'],
  worm: ['a sandworm', 'A long, wriggling sandworm. Excellent bait.'],
  fish: ['a lake trout', 'A fat silver trout, fresh from Mirror Lake.'],
  bottle: ['a bottle with a note', 'A green glass bottle with a rolled-up note inside.'],
  mushroom: ['a red mushroom', 'A red mushroom with white spots. It smells odd.'],
};

export const DEATHS = {
  moat: 'You slip off the bank into the cold, dark moat. Weighed down by your boots, you sink like a stone.',
  lake: 'You wade into Mirror Lake. The bottom drops away suddenly, and the black water closes over your head.',
  river: 'The current sweeps your feet out from under you. You are carried away downstream, never to be seen again.',
  bog: 'The bog grabs your legs and pulls you down, inch by inch. Mother Brisk shakes her head sadly.',
  sea: 'A great grey wave knocks you off your feet and drags you out to sea.',
  cliff: 'You step too close to the edge. The crumbling rock gives way, and you plummet onto the rocks far below.',
  bear: 'The bear opens one eye. Then both. That was not a pleasant way to wake up — for either of you.',
  wolf: 'The grey wolf leaps! Your quest ends here, in the jaws of a hungry wolf.',
  eagle: 'The sea eagle slams into you with its talons out. You lose your grip on the rope and fall... and fall.',
  grave: 'You stumble forward in the darkness. Your foot finds nothing at all, and you tumble headfirst into an open grave. How fitting.',
  mushroom: 'The mushroom tastes awful. Your vision swims, your knees buckle... You should have listened to the country folk.',
};
