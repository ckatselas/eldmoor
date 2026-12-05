import { W, H, Buf } from './gfx.js';
import { ROOMS, ITEMS, DEATHS, drawWalls, wallBlocks } from './rooms.js';
import { HERO, WOLF } from './sprites.js';
import { parse } from './parser.js';
import * as snd from './sound.js';

const SX = 0.7, SY = 0.45;
export const MAX_SCORE = 100;
const SAVE_KEY = 'eldmoor-quest-save';
const clone = (o) => JSON.parse(JSON.stringify(o));

export class Game {
  constructor(cb = {}) {
    this.cb = cb;
    this.bg = new Buf(); this.buf = new Buf();
    this.keys = { dx: 0, dy: 0 };
    this.title = true;
    this.t = 0;
    this.newGame();
  }

  newGame() {
    this.s = { room: 'throne', x: 80, y: 150, dir: 'up', inv: [], flags: {}, score: 0, scored: {}, coins: 0 };
    this.queue = []; this.dead = false; this.won = false;
    this.target = null; this.pending = null; this.wolf = null;
    this.cb.onScore?.(0); this.cb.onMessage?.(null);
  }

  start() { this.title = false; this.newGame(); this.enterRoom('throne'); }

  get room() { return ROOMS[this.s.room]; }

  get ctx() {
    if (this._ctx) return this._ctx;
    const g = this;
    this._ctx = {
      get s() { return g.s; },
      say: (t, then) => g.say(t, then),
      has: (i) => g.s.inv.includes(i),
      add: (i) => { if (!g.s.inv.includes(i)) g.s.inv.push(i); },
      remove: (i) => { g.s.inv = g.s.inv.filter((x) => x !== i); },
      is: (f) => !!g.s.flags[f],
      set: (f, v = true) => { g.s.flags[f] = v; g.bgDirty = true; },
      score: (k, p) => g.addScore(k, p),
      near: (x, y, d = 20) => Math.hypot(g.s.x - x, (g.s.y - y) * 0.6) <= d,
      far: () => g.say("You're not close enough."),
      die: (k) => g.die(k),
      go: (r, x, y) => g.go(r, x, y),
      sfx: (n) => snd.sfx(n),
      win: () => g.win(),
      coin(key, x, y, msg) {
        if (!this.near(x, y, 18)) { this.far(); return true; }
        this.set(key); g.s.coins++; this.score(key, 3); this.sfx('get'); this.say(msg); return true;
      },
    };
    return this._ctx;
  }

  // ---------- messages ----------
  say(text, then) {
    this.queue.push({ text, then });
    if (this.queue.length === 1) this.cb.onMessage?.(text);
  }
  get paused() { return this.queue.length > 0 || this.dead || this.won || this.title; }
  dismiss() {
    const m = this.queue.shift();
    this.cb.onMessage?.(this.queue[0]?.text ?? null);
    m?.then?.();
  }

  addScore(key, pts) {
    if (this.s.scored[key]) return;
    this.s.scored[key] = true; this.s.score += pts;
    this.cb.onScore?.(this.s.score);
  }

  // ---------- rooms ----------
  enterRoom(id) {
    this.s.room = id;
    this.bgDirty = true; this.target = null; this.pending = null; this.wolf = null; this.wolfTimer = 0;
    const r = this.room;
    if (r.wolves && Math.random() < 0.4) this.wolfTimer = 120 + Math.floor(Math.random() * 180);
    this.snap = clone(this.s);
    r.onEnter?.(this.ctx);
  }
  go(id, x, y) { this.s.x = x; this.s.y = y; this.enterRoom(id); }

  isBlocked(room, x, y) {
    if (x < 0 || x > W - 1 || y < 0 || y > H - 1) return true;
    const c = this.ctx;
    const bl = room.blocked ? (px, py) => room.blocked(px, py, c) : (px, py) => py < (room.horizon || 0);
    if (bl(x - 2, y) || bl(x + 2, y) || bl(x, y)) return true;
    if (wallBlocks(room, x - 2, y) || wallBlocks(room, x + 2, y)) return true;
    for (const p of room.props?.(c) || []) {
      if (!p.foot) continue;
      const [fx, fy, fw, fh] = p.foot;
      if (x + 2 >= fx && x - 2 < fx + fw && y >= fy && y - 1 < fy + fh) return true;
    }
    return false;
  }
  safe(room, x, y) { return !this.isBlocked(room, x, y) && !room.hazard?.(x, y, this.ctx); }

  exit(dir, coord) {
    let dest = this.room.exits[dir], x, y;
    if (Array.isArray(dest)) [dest, x, y] = dest;
    const nr = ROOMS[dest];
    if (x === undefined) {
      if (dir === 'w') { x = W - 2; y = coord; }
      if (dir === 'e') { x = 1; y = coord; }
      if (dir === 'n') { x = coord; y = H - 2; }
      if (dir === 's') { x = coord; y = (nr.horizon || 0) + 3; }
    }
    const vertical = dir === 'n' || dir === 's';
    for (let d = 0; d < 120; d++) {
      const cands = vertical ? [[x + d, y], [x - d, y], [x, y - d]] : [[x, y + d], [x, y - d], [x + (dir === 'e' ? d : -d), y]];
      const ok = cands.find(([cx, cy]) => this.safe(nr, cx, cy));
      if (ok) { [x, y] = ok; break; }
    }
    this.go(dest, x, y);
  }

  // ---------- input ----------
  walkTo(x, y) {
    if (this.paused) return;
    const ex = this.room.exits || {};
    // taps near an edge with an exit keep walking off-screen
    // generous edge zones: a tap anywhere near an open edge walks you off the screen
    const top = this.room.horizon || 0;
    if (x < 16 && ex.w) x = -3; else if (x > W - 17 && ex.e) x = W + 2; else x = Math.max(0, Math.min(W - 1, x));
    if (y > H - 14 && ex.s) y = H + 2; else if (ex.n && y < top + 10) y = -3; else y = Math.max(0, Math.min(H - 1, y));
    this.target = { x, y }; this.pending = null;
  }

  hotspotAt(x, y) {
    const hs = this.room.hotspots?.(this.ctx) || [];
    for (let i = hs.length - 1; i >= 0; i--) { const [rx, ry, rw, rh] = hs[i].r; if (x >= rx && x < rx + rw && y >= ry && y < ry + rh) return hs[i]; }
    return null;
  }

  act(mode, x, y) {
    if (this.paused) return;
    const hs = this.hotspotAt(x, y), v = mode.verb, item = mode.item;
    if (!hs) {
      if (v === 'look') return this.command('look');
      if (v === 'talk') return this.command('talk');
      if (item) return this.command(`use ${item}`);
      return this.walkTo(x, y);
    }
    const n = hs.n;
    const cmd = v === 'give' ? `give ${item} to ${n}` : item ? `use ${item} on ${n}` : `${v} ${n}`;
    if (v !== 'look' && hs.at && Math.hypot(this.s.x - hs.at[0], (this.s.y - hs.at[1]) * 0.6) > 12) {
      this.target = { x: hs.at[0], y: hs.at[1] }; this.pending = cmd;
    } else this.command(cmd);
  }

  command(text) {
    if (this.dead || this.won || this.title) return;
    const raw = text.trim();
    if (!raw) return;
    this.exec(parse(raw), raw);
  }

  exec(p, raw) {
    let { v, o, io } = p;
    const c = this.ctx, room = this.room;
    const has = c.has;
    if (v === 'use') {
      if (o === 'horn') v = 'blow';
      else if (o === 'rope') v = 'throw';
      else if (o === 'rod' || o === 'worm') v = 'fish';
      else if (o === 'fish') v = io ? 'give' : 'throw';
      else if (['sun', 'moon', 'star'].includes(o)) v = 'push';
      else if (o === 'mushroom') v = 'eat';
      else if (o === 'bottle' || o === 'note') { v = 'read'; o = 'note'; }
      else if ((o === 'honey' || o === 'apple') && io) v = 'give';
      else if (o === 'jar' && (io === 'hive' || io === 'honey')) { v = 'get'; o = 'honey'; }
      else if (o === 'lantern') { this.say("The Warden's Lantern glows warmly in your hand."); return; }
      else if (['tree', 'nest', 'rope'].includes(o) && room.id === 'cliff') v = 'climb';
      else if (o === 'woman' || o === 'king') v = 'talk';
      else if (o === 'sign') v = 'read';
      else if (o === 'door' || o === 'hut' || o === 'cave' || o === 'castle') v = o === 'door' ? 'open' : 'enter';
      else if (o === 'hive') v = 'get';
    }
    if (v === 'read' && o === 'bottle') o = 'note';
    if (v === 'look' && o === 'note' && has('bottle')) v = 'read';
    if (room.act?.(v, o, io, c)) return;
    this.global(v, o, io, p, raw);
  }

  global(v, o, io, p, raw) {
    const c = this.ctx, room = this.room, has = c.has;
    const unknown = o && o.startsWith('?') ? o.slice(1) : null;
    const nouns = new Set((room.hotspots?.(c) || []).map((h) => h.n).concat(Object.keys(room.look || {})));
    const here = (n) => nouns.has(n);
    switch (v) {
      case 'look': {
        if (!o) return this.say(room.desc(c));
        if (o === 'me') return this.say('You are Sir Wren: young, keen, and a little muddy around the boots.');
        if (has(o)) return this.say(ITEMS[o][1]);
        if (o === 'coin' && this.s.coins) return this.say(`You have ${this.s.coins} gold coin${this.s.coins > 1 ? 's' : ''}.`);
        const l = room.look?.[o];
        if (l) return this.say(typeof l === 'function' ? l(c) : l);
        if (o === 'sky') return this.say('Blue sky, with a few fluffy clouds.');
        if (o === 'wolf' && this.wolf) return this.say('A lean grey wolf with yellow eyes. It\'s coming for you!');
        return this.say(unknown ? `You don't see any ${unknown} here.` : 'You see nothing special.');
      }
      case 'inv': {
        const items = this.s.inv.map((i) => ITEMS[i][0]);
        if (this.s.coins) items.push(`${this.s.coins} gold coin${this.s.coins > 1 ? 's' : ''}`);
        return this.say(items.length ? `You are carrying:\n\n${items.map((i) => '  ' + i).join('\n')}` : 'You aren\'t carrying anything.');
      }
      case 'get':
        if (o && has(o)) return this.say('You already have that.');
        if (o === 'wolf') return this.say('Ha! Good one.');
        if (o && here(o)) return this.say('You can\'t take that.');
        return this.say(o ? `You don't see ${unknown ? 'any ' + unknown : 'that'} here.` : 'Get what?');
      case 'drop': return this.say(o && has(o) ? 'You\'d better hang on to that. You might need it.' : 'You don\'t have that.');
      case 'eat':
        if (o === 'mushroom' && has('mushroom')) return this.die('mushroom');
        if (o === 'apple' && has('apple')) return this.say('You\'re not that hungry. Maybe someone else needs it more.');
        if (o === 'honey' && has('honey')) return this.say('You dip a finger in. Delicious! But you\'d better save the rest.');
        if (o === 'fish' && has('fish')) return this.say('Raw? No thanks.');
        if (o === 'worm' && has('worm')) return this.say('Absolutely not.');
        return this.say(o && has(o) ? 'That isn\'t food.' : 'You have nothing like that to eat.');
      case 'read':
        if (o === 'note' && has('bottle')) {
          this.addScore('note', 2);
          return this.say('You uncork the bottle and unroll the damp note:\n\n"To whoever finds this: the Warden\'s Lantern was stolen by thieves who fled into the Grey Peaks. I heard their screams from the cave there... and then a great roar. Something big lives in that cave. Go carefully."');
        }
        if (o === 'sign' && here('sign')) return room.act('read', 'sign', null, c);
        return this.say(o ? 'There\'s nothing to read on that.' : 'Read what?');
      case 'blow':
        if (o === 'horn' && has('horn')) { snd.sfx('horn'); return this.say('A clear, ringing note echoes across the land. Nothing happens here.'); }
        return this.say('You don\'t have anything like that to blow.');
      case 'throw':
        if (o && !has(o)) return this.say('You don\'t have that.');
        if (o === 'rope') return this.say('There\'s nothing here worth throwing a rope over.');
        return this.say(o ? 'You\'d rather keep that.' : 'Throw what?');
      case 'give':
        if (o && !has(o)) return this.say('You don\'t have that.');
        return this.say(io && here(io) ? 'They don\'t seem interested.' : 'There is no one here to give that to.');
      case 'talk':
        if (o === 'wolf' && this.wolf) return this.say('The wolf is not in the mood for a chat.');
        if (o && here(o)) return this.say('There\'s no answer.');
        return this.say('There\'s no one here to talk to. You chat to yourself for a bit.');
      case 'use':
        if (o && has(o)) return this.say('You can\'t work out how to use that here.');
        return this.say(o ? 'You don\'t have that.' : 'Use what?');
      case 'open': return this.say(o && here(o) ? 'It won\'t open.' : 'There\'s nothing here to open.');
      case 'climb': return this.say('There\'s nothing here you can climb.');
      case 'enter': return this.say('You can\'t go in there. Just walk where you want to go.');
      case 'fish': return this.say(has('rod') ? 'There\'s nowhere to fish here.' : 'You have nothing to fish with.');
      case 'swim': return this.say('In these boots? You\'d sink like a stone.');
      case 'jump': return this.say('You jump up and down. You feel a bit silly.');
      case 'push': return this.say('It won\'t budge.');
      case 'attack':
        if (o === 'wolf' && this.wolf) return this.say('You have no weapon! Run!');
        return this.say('A knight of Eldmoor does not attack without a good reason.');
      case 'sleep': return this.say('There\'s no time for that. The realm needs you!');
      case 'pray': return this.say('You say a quick prayer. You feel a little braver.');
      case 'smell': return this.say(room.id === 'forest' ? 'Pine needles and honey.' : 'Fresh air.');
      case 'listen': return this.say(room.id === 'mountain' ? 'Deep, slow snoring echoes from the cave.' : 'Birds, wind, and your own breathing.');
      case 'drink': return this.say('You\'re not thirsty.');
      case 'wake': return this.say('Wake whom?');
      case 'light': return this.say(has('lantern') ? 'The Lantern is already alight. It always is.' : 'You have nothing to light.');
      case 'score': return this.say(`Your score is ${this.s.score} of ${MAX_SCORE}.`);
      case 'help': return this.say('Type commands like LOOK, LOOK TREE, GET APPLE, TALK TO WOMAN, GIVE APPLE TO WOMAN, USE ROPE, CLIMB TREE, BLOW HORN, READ SIGN, INVENTORY.\n\nOr tap a verb button, then tap something in the picture. Tap the ground to walk there.\n\nSAVE, RESTORE and RESTART work too.');
      case 'save': return this.save();
      case 'restore': return this.restore();
      case 'restart': this.start(); return undefined;
      case 'sound': {
        const want = /off/.test(p.rest) ? false : /on/.test(p.rest) ? true : !snd.isOn();
        snd.setOn(want); this.cb.onSound?.(want); return this.say(`Sound is ${want ? 'on' : 'off'}.`);
      }
      default: return this.say(`I don't understand "${raw}".`);
    }
  }

  // ---------- save / death / win ----------
  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); this.say('Game saved.'); } catch (e) { this.say('Sorry, the game could not be saved.'); }
  }
  hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
  restore() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* */ }
    if (!d) { this.queue = []; this.cb.onMessage?.(null); return this.say('There is no saved game.'); }
    this.title = false; this.dead = false; this.won = false; this.queue = []; this.cb.onMessage?.(null);
    this.s = d; this.cb.onScore?.(d.score);
    this.bgDirty = true; this.target = null; this.pending = null; this.wolf = null; this.wolfTimer = 0;
    this.snap = clone(this.s);
    this.say('Game restored.');
    return undefined;
  }
  retry() {
    this.dead = false; this.queue = []; this.cb.onMessage?.(null);
    this.s = clone(this.snap); this.cb.onScore?.(this.s.score);
    this.bgDirty = true; this.target = null; this.pending = null; this.wolf = null; this.wolfTimer = 0;
  }
  die(key) {
    if (this.dead) return;
    this.dead = true; this.target = null; this.pending = null; this.queue = []; this.cb.onMessage?.(null);
    snd.sfx('death');
    this.cb.onDeath?.(DEATHS[key] || 'You have died.');
  }
  win() {
    this.addScore('victory', 12);
    this.won = true; snd.sfx('victory');
    this.cb.onWin?.(this.s.score);
  }

  // ---------- simulation ----------
  update() {
    this.t++;
    if (this.paused) return;
    this.step();
    if (this.dead || this.paused) return;
    this.updateWolf();
  }

  step() {
    const s = this.s, room = this.room;
    let mx = 0, my = 0, arrive = false;
    if (this.keys.dx || this.keys.dy) { mx = this.keys.dx * SX; my = this.keys.dy * SY; this.target = null; this.pending = null; }
    else if (this.target) {
      const vx = this.target.x - s.x, vy = this.target.y - s.y, len = Math.hypot(vx / SX, vy / SY);
      if (len <= 1) { mx = vx; my = vy; arrive = true; } else { mx = vx / len; my = vy / len; }
    }
    if (!mx && !my) { this.moving = false; if (arrive) this.arrived(); return; }
    if (Math.abs(mx) * 2 >= Math.abs(my) * 1.2) s.dir = mx < 0 ? 'left' : 'right'; else s.dir = my < 0 ? 'up' : 'down';
    let nx = s.x + mx, ny = s.y + my;
    const ex = room.exits || {};
    if (nx < 0) { if (ex.w) return this.exit('w', s.y); nx = 0; }
    if (nx > W - 1) { if (ex.e) return this.exit('e', s.y); nx = W - 1; }
    if (ny > H - 1) { if (ex.s) return this.exit('s', s.x); ny = H - 1; }
    if (ex.n && ny < (room.horizon || 0)) return this.exit('n', s.x);
    let ok = false;
    if (!this.isBlocked(room, nx, ny)) ok = true;
    else if (mx && Math.abs(mx) > 0.05 && !this.isBlocked(room, nx, s.y)) { ny = s.y; ok = true; }
    else if (my && Math.abs(my) > 0.05 && !this.isBlocked(room, s.x, ny)) { nx = s.x; ok = true; }
    if (!ok || (nx === s.x && ny === s.y)) { this.moving = false; this.arrived(); return; }
    if (this.pending && room.hazard?.(nx, ny, this.ctx)) {
      this.pending = null; this.target = null; this.moving = false;
      return this.say('You can\'t get there safely from here.');
    }
    s.x = nx; s.y = ny; this.moving = true;
    const hz = room.hazard?.(s.x, s.y, this.ctx);
    if (hz) return this.die(hz);
    room.trigger?.(this.ctx);
    if (arrive) this.arrived();
  }

  arrived() {
    this.target = null; this.moving = false;
    if (this.pending) { const p = this.pending; this.pending = null; this.command(p); }
  }

  updateWolf() {
    const s = this.s;
    if (this.wolfTimer > 0 && --this.wolfTimer === 0) {
      const left = s.x > 80;
      this.wolf = { x: left ? 2 : W - 3, y: Math.max((this.room.horizon || 60) + 8, Math.min(160, s.y)), flip: !left };
      snd.sfx('growl');
    }
    const w = this.wolf;
    if (!w) return;
    const dx = s.x - w.x, dy = s.y - w.y, len = Math.hypot(dx / 0.42, dy / 0.3) || 1;
    w.x += dx / len; w.y += dy / len; w.flip = dx < 0;
    if (Math.abs(dx) < 5 && Math.abs(dy) < 3) this.die('wolf');
  }

  // ---------- rendering ----------
  render(ctx2d, img) {
    const b = this.buf, c = this.ctx;
    if (this.title) { this.drawTitle(b); b.toImageData(img); ctx2d.putImageData(img, 0, 0); return; }
    const room = this.room;
    if (this.bgDirty || this.bgRoom !== room.id) { this.bg.clear(0); room.draw(this.bg, c); drawWalls(this.bg, room); this.bgDirty = false; this.bgRoom = room.id; }
    b.copyFrom(this.bg);
    room.anim?.(b, c, this.t);
    const list = [...(room.props?.(c) || [])];
    const s = this.s;
    if (!this.dead) {
      const frame = this.moving ? [0, 1, 0, 2][Math.floor(this.t / 7) % 4] : 0;
      let spr, flip = false;
      if (s.dir === 'left' || s.dir === 'right') { spr = HERO.side[frame === 0 ? 0 : 1]; flip = s.dir === 'left'; }
      else { const set = HERO[s.dir]; spr = set[frame === 0 ? 0 : 1]; flip = frame === 2; }
      list.push({ y: s.y + 0.01, draw: (bb) => bb.sprite(spr, s.x, s.y, flip) });
    } else {
      list.push({ y: s.y, draw: (bb) => { bb.rect(s.x - 8, s.y - 3, 16, 3, 1); bb.hline(s.x - 9, s.x + 9, s.y - 4, 9); } });
    }
    if (this.wolf) { const w = this.wolf; list.push({ y: w.y, draw: (bb) => bb.sprite(WOLF[Math.floor(this.t / 6) % 2], w.x, w.y, w.flip) }); }
    list.sort((a, z) => a.y - z.y).forEach((p) => p.draw(b));
    b.toImageData(img); ctx2d.putImageData(img, 0, 0);
  }

  drawTitle(b) {
    if (!this.titleBg) {
      const t = new Buf();
      t.rect(0, 0, W, H, 1); t.rect(0, 0, W, 60, [1, 0]);
      t.speckle(0, 0, W, 90, 15, 50, 77); t.speckle(0, 0, W, 90, 7, 40, 78);
      t.ellipse(128, 26, 9, 9, 14); t.ellipse(132, 23, 8, 8, [1, 0]);
      t.poly([0, 140, 40, 116, 90, 128, 160, 110, 160, 168, 0, 168], 0);
      t.rect(52, 62, 56, 60, 0); t.rect(40, 46, 14, 76, 0); t.rect(106, 46, 14, 76, 0); t.rect(74, 36, 12, 30, 0);
      [40, 106].forEach((x) => { for (let i = x; i < x + 14; i += 4) t.rect(i, 42, 2, 4, 0); });
      for (let i = 52; i < 108; i += 4) t.rect(i, 58, 2, 4, 0);
      for (let i = 74; i < 86; i += 4) t.rect(i, 32, 2, 4, 0);
      t.poly([74, 32, 80, 22, 86, 32], 0); t.line(80, 22, 80, 14, 0); t.rect(81, 14, 5, 3, 4);
      [[46, 60], [112, 60], [62, 80], [94, 80], [78, 50], [70, 96], [88, 96]].forEach(([x, y]) => t.rect(x, y, 2, 3, 14));
      this.titleBg = t;
    }
    b.copyFrom(this.titleBg);
    if ((this.t >> 5) % 2) b.px(20, 30, 15);
    b.rect(84, 15, 2, 2, (this.t >> 4) % 2 ? 4 : 12);
  }
}
