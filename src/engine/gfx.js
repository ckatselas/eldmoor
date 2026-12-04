// 160x168 "fat pixel" EGA frame buffer, AGI-style (each pixel is 2:1 wide on screen)
export const W = 160, H = 168;
export const PAL = ['#000000', '#0000AA', '#00AA00', '#00AAAA', '#AA0000', '#AA00AA', '#AA5500', '#AAAAAA',
  '#555555', '#5555FF', '#55FF55', '#55FFFF', '#FF5555', '#FF55FF', '#FFFF55', '#FFFFFF'];
const PAL32 = new Uint32Array(16);
PAL.forEach((h, i) => {
  const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
  PAL32[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
});

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// colour may be a number (0-15) or a [a,b] dither pair
export class Buf {
  constructor() { this.p = new Uint8Array(W * H); }
  copyFrom(o) { this.p.set(o.p); }
  clear(c = 0) { this.p.fill(c); }
  px(x, y, c) {
    x = Math.floor(x); y = Math.floor(y);
    if (c == null || x < 0 || y < 0 || x >= W || y >= H) return;
    this.p[y * W + x] = typeof c === 'number' ? c : (((x + y) & 1) ? c[1] : c[0]);
  }
  get(x, y) { x = Math.floor(x); y = Math.floor(y); return (x < 0 || y < 0 || x >= W || y >= H) ? 0 : this.p[y * W + x]; }
  hline(x1, x2, y, c) {
    if (x1 > x2) [x1, x2] = [x2, x1];
    for (let x = Math.round(x1); x <= Math.round(x2); x++) this.px(x, y, c);
  }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) this.hline(x, x + w - 1, y + j, c); }
  poly(pts, c) {
    const n = pts.length / 2;
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) { minY = Math.min(minY, pts[i * 2 + 1]); maxY = Math.max(maxY, pts[i * 2 + 1]); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < n; i++) {
        const x1 = pts[i * 2], y1 = pts[i * 2 + 1], j = (i + 1) % n, x2 = pts[j * 2], y2 = pts[j * 2 + 1];
        if ((y1 <= yc && y2 > yc) || (y2 <= yc && y1 > yc)) xs.push(x1 + (yc - y1) * (x2 - x1) / (y2 - y1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) this.hline(Math.round(xs[k]), Math.round(xs[k + 1]) - 1, y, c);
    }
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      this.hline(cx - w, cx + w, Math.round(cy + y), c);
    }
  }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  speckle(x, y, w, h, c, n, seed) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) this.px(x + r() * w, y + r() * h, c);
  }
  // sprite rows use hex digits for palette index, '.' transparent. Anchored at bottom-centre.
  sprite(spr, x, y, flip = false) {
    const h = spr.length, w = spr[0].length;
    const left = Math.round(x - w / 2), top = Math.round(y - h + 1);
    for (let j = 0; j < h; j++) {
      const row = spr[j];
      for (let i = 0; i < w; i++) {
        const ch = row[flip ? w - 1 - i : i];
        if (ch && ch !== '.') this.px(left + i, top + j, parseInt(ch, 16));
      }
    }
  }
  toImageData(img) {
    const d = new Uint32Array(img.data.buffer);
    for (let i = 0; i < this.p.length; i++) d[i] = PAL32[this.p[i]];
  }
}
