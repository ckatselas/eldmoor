export const VERBS = {
  look: 'look', l: 'look', examine: 'look', x: 'look', inspect: 'look', check: 'look', search: 'look', see: 'look', view: 'look', observe: 'look',
  get: 'get', take: 'get', grab: 'get', pick: 'get', collect: 'get', steal: 'get', fetch: 'get',
  use: 'use', apply: 'use',
  give: 'give', offer: 'give', feed: 'give', hand: 'give',
  open: 'open', unlock: 'open',
  talk: 'talk', speak: 'talk', ask: 'talk', greet: 'talk', hello: 'talk', hi: 'talk', chat: 'talk', say: 'talk',
  climb: 'climb', scale: 'climb', fish: 'fish', angle: 'fish', cast: 'fish', catch: 'fish',
  blow: 'blow', play: 'blow', toot: 'blow', ring: 'blow',
  throw: 'throw', toss: 'throw', tie: 'throw', hang: 'throw', lasso: 'throw', fling: 'throw',
  eat: 'eat', bite: 'eat', taste: 'eat', drink: 'drink',
  read: 'read',
  i: 'inv', inv: 'inv', inventory: 'inv', items: 'inv',
  enter: 'enter', go: 'enter', walk: 'enter',
  swim: 'swim', dive: 'swim', wade: 'swim', jump: 'jump',
  push: 'push', press: 'push', touch: 'push', tap: 'push', move: 'push', pull: 'push', lift: 'push', dig: 'push',
  drop: 'drop', put: 'drop',
  help: 'help', '?': 'help', hint: 'help', hints: 'help',
  save: 'save', restore: 'restore', load: 'restore', restart: 'restart',
  score: 'score', sound: 'sound', music: 'sound',
  kill: 'attack', attack: 'attack', fight: 'attack', hit: 'attack', punch: 'attack', kick: 'attack',
  wake: 'wake', sleep: 'sleep', pray: 'pray', smell: 'smell', sniff: 'smell', listen: 'listen', light: 'light',
};

export const NOUNS = {
  apple: 'apple', apples: 'apple', fruit: 'apple',
  jar: 'jar', pot: 'jar',
  honey: 'honey', hive: 'hive', beehive: 'hive', bees: 'hive', bee: 'hive',
  bear: 'bear', lantern: 'lantern', lamp: 'lantern', light: 'lantern',
  rope: 'rope', coil: 'rope', post: 'post',
  horn: 'horn', nest: 'nest',
  door: 'door', slab: 'door', carving: 'door', seal: 'door',
  sunstone: 'sunstone', gem: 'sunstone', crystal: 'sunstone', jewel: 'sunstone',
  coin: 'coin', coins: 'coin', gold: 'coin', glint: 'coin', sparkle: 'coin',
  bottle: 'bottle', note: 'note', message: 'note', paper: 'note', letter: 'note',
  sign: 'sign', signpost: 'sign',
  mushroom: 'mushroom', mushrooms: 'mushroom', toadstool: 'mushroom', toadstools: 'mushroom',
  king: 'king', oswin: 'king', majesty: 'king',
  woman: 'woman', lady: 'woman', granny: 'woman', brisk: 'woman', herbalist: 'woman', mother: 'woman', crone: 'woman',
  hut: 'hut', house: 'hut', cottage: 'hut', chimney: 'hut',
  tree: 'tree', trees: 'tree', oak: 'tree', branch: 'tree', branches: 'tree', pine: 'tree', pines: 'tree', trunk: 'tree',
  castle: 'castle', wall: 'castle', walls: 'castle', tower: 'castle', towers: 'castle', gate: 'castle',
  moat: 'water', water: 'water', lake: 'water', river: 'water', stream: 'water', pool: 'water', bog: 'water', swamp: 'water', sea: 'water', ocean: 'water', waves: 'water',
  bridge: 'bridge', drawbridge: 'bridge', dock: 'dock', pier: 'dock', jetty: 'dock', planks: 'dock',
  cave: 'cave', cavern: 'cave',
  stones: 'stones', stone: 'stones', runes: 'runes', rune: 'runes', symbols: 'runes',
  sun: 'sun', moon: 'moon', crescent: 'moon', star: 'star',
  rod: 'rod', pole: 'rod', line: 'rod', hook: 'rod', worm: 'worm', worms: 'worm', sandworm: 'worm', bait: 'worm', casts: 'worm',
  fish: 'fish', trout: 'fish', eagle: 'eagle', bird: 'eagle', grave: 'grave', graves: 'grave', tomb: 'grave', tombs: 'grave', crypt: 'crypt', lid: 'altar', steps: 'crypt', rock: 'rocks', rocks: 'rocks', boulder: 'rocks', boulders: 'rocks', rubble: 'rocks',
  mountain: 'mountain', mountains: 'mountain', peak: 'mountain',
  chapel: 'chapel', ruins: 'chapel', church: 'chapel', altar: 'altar',
  cliff: 'cliff', edge: 'cliff',
  sand: 'sand', beach: 'sand', shore: 'sand',
  grass: 'grass', flowers: 'grass', meadow: 'grass', ground: 'grass',
  reeds: 'reeds', reed: 'reeds', rushes: 'reeds',
  wolf: 'wolf', fence: 'fence', hedge: 'hedge', hedges: 'hedge', bushes: 'hedge', bush: 'hedge', thicket: 'hedge', throne: 'throne', banner: 'banner', banners: 'banner', carpet: 'carpet',
  path: 'path', road: 'path', sky: 'sky', me: 'me', myself: 'me', self: 'me', wren: 'me',
};

const STOP = new Set(['the', 'a', 'an', 'some', 'my', 'this', 'that', 'it', 'up', 'down', 'of', 'from', 'out', 'please', 'again', 'around', 'carefully']);
const PREPS = new Set(['to', 'on', 'at', 'with', 'into', 'onto', 'over', 'in', 'for', 'under', 'inside']);

function findNoun(ws) {
  for (let i = ws.length - 1; i >= 0; i--) if (NOUNS[ws[i]]) return NOUNS[ws[i]];
  const f = ws.filter((w) => !STOP.has(w) && !PREPS.has(w));
  return f.length ? '?' + f[f.length - 1] : null;
}

export function parse(text) {
  let t = text.toLowerCase().replace(/[^a-z0-9?\s]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^pick up /, 'get ').replace(/^look at /, 'look ').replace(/^look around$/, 'look')
    .replace(/^(talk|speak) (to|with) /, 'talk ').replace(/^(go|walk) (in|into|inside) /, 'enter ')
    .replace(/^climb (up|down) /, 'climb ').replace(/^put down /, 'drop ').replace(/^look in(side)? /, 'look ');
  const words = t.split(' ');
  const verbWord = words[0];
  const v = VERBS[verbWord] || null;
  const rest = words.slice(1);
  const a = [], b = [];
  let hit = false;
  for (const w of rest) {
    if (!hit && PREPS.has(w) && a.some((x) => !STOP.has(x))) { hit = true; continue; }
    (hit ? b : a).push(w);
  }
  let o = findNoun(a), io = findNoun(b);
  if (!hit && v === 'give') {
    const ns = a.filter((w) => NOUNS[w]).map((w) => NOUNS[w]);
    if (ns.length >= 2) { io = ns[0]; o = ns[1]; }
  }
  return { v, o, io, verbWord, rest: rest.join(' ') };
}
