#!/usr/bin/env node
// SNES Mode 1 BG1 artwork exporter. Usage: node pack-title.cjs title.png output-directory
// Requires Node.js 18+ and ImageMagick 7. All output offsets are relative to the selected BG bases.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const [source, dest] = process.argv.slice(2);
if (!source || !dest) throw Error('Usage: node pack-title.cjs title.png output-directory');
const file = name => path.join(dest, name);
const input = 'PNG:' + path.resolve(source);
const info = execFileSync('magick', ['identify', '-format', '%wx%h %[opaque]', input]);
if (String(info).toLowerCase() !== '256x224 true') throw Error('Expected one opaque 256x224 PNG');
const rgb = execFileSync('magick', [input, '-colorspace', 'sRGB', '-depth', '8', 'rgb:-']);
assert.equal(rgb.length, 256 * 224 * 3);
const five = x => Math.round(x * 31 / 255);
const pack = (r, g, b) => r | (g << 5) | (b << 10);
const red = c => c & 31, green = c => c >> 5 & 31, blue = c => c >> 10;
const expand = x => (x << 3) | (x >> 2);
const counts = new Int32Array(32768);
const tiles = Array.from({length: 32 * 28}, (_, t) => {
  const members = new Map();
  const pixels = Array.from({length: 64}, (_, p) => {
    const x = t % 32 * 8 + p % 8, y = (t >> 5) * 8 + (p >> 3);
    const i = 3 * (y * 256 + x);
    const c = pack(five(rgb[i]), five(rgb[i + 1]), five(rgb[i + 2]));
    counts[c]++;
    members.set(c, (members.get(c) || 0) + 1);
    return c;
  });
  return {pixels, hist: [...members], bank: 0};
});
const backdrop = counts.indexOf(Math.max(...counts));
function distance(a, b) {
  const r = red(a) - red(b), g = green(a) - green(b), bl = blue(a) - blue(b);
  return 3 * r * r + 4 * g * g + 2 * bl * bl;
}
function closest(c, colors) {
  let index = 0, best = Infinity;
  for (let i = 0; i < colors.length; i++) {
    const d = distance(c, colors[i]);
    if (d < best) { best = d; index = i; }
  }
  return index;
}

// Build a 16-entry bank with weighted farthest-first seeds, then refine the 15 free colors.
function fit(group) {
  const weights = new Map();
  for (const t of group) for (const [c, n] of t.hist) weights.set(c, (weights.get(c) || 0) + n);
  const samples = Array.from(weights, ([color, n]) => ({color, n, error: Infinity}));
  const colors = [backdrop];
  while (colors.length < 16) {
    let candidate = backdrop, highest = 0;
    for (const s of samples) {
      s.error = Math.min(s.error, distance(s.color, colors.at(-1)));
      const score = s.error * Math.sqrt(s.n);
      if (score > highest) { highest = score; candidate = s.color; }
    }
    if (!highest) break;
    colors.push(candidate);
  }
  for (let pass = 0; pass < 12; pass++) {
    const sums = colors.map(() => [0, 0, 0, 0]);
    for (const {color, n} of samples) {
      const row = sums[closest(color, colors)];
      row[0] += red(color) * n; row[1] += green(color) * n; row[2] += blue(color) * n; row[3] += n;
    }
    let changed = false;
    for (let i = 1; i < colors.length; i++) {
      const [r, g, b, n] = sums[i];
      if (!n) continue;
      const c = pack(Math.round(r / n), Math.round(g / n), Math.round(b / n));
      if (colors[i] !== c) { colors[i] = c; changed = true; }
    }
    if (!changed) break;
  }
  return colors;
}

// A map entry chooses one bank for its whole tile. Add a bank for the worst represented
// tile, reassign all tiles by total error, and retain the best complete set encountered.
function selectBanks(banks) {
  const errors = banks.map(colors => {
    const table = new Int32Array(32768);
    for (let c = 0; c < counts.length; c++) if (counts[c]) table[c] = distance(c, colors[closest(c, colors)]);
    return table;
  });
  let total = 0, worst = 0, seed;
  for (const tile of tiles) {
    let best = Infinity;
    for (let bank = 0; bank < errors.length; bank++) {
      let cost = 0;
      for (const [c, n] of tile.hist) cost += errors[bank][c] * n;
      if (cost < best) { best = cost; tile.bank = bank; }
    }
    total += best;
    if (best > worst) { worst = best; seed = tile; }
  }
  return {total, seed};
}
let banks = [fit(tiles)];
while (banks.length < (process.argv[4] === '--reserve-bg2' ? 6 : 7)) {
  const {seed} = selectBanks(banks);
  if (!seed) break;
  let trial = [...banks, fit([seed])], minimum = Infinity;
  for (let pass = 0; pass < 8; pass++) {
    const {total} = selectBanks(trial);
    if (total >= minimum) break;
    minimum = total;
    banks = trial;
    trial = banks.map((colors, i) => {
      const group = tiles.filter(t => t.bank === i);
      return group.length ? fit(group) : colors;
    });
  }
}
selectBanks(banks);

fs.mkdirSync(dest, {recursive: true});
const pal = Buffer.alloc(256), map = Buffer.alloc(2048), blank = Buffer.alloc(32);
for (let i = 0; i < 128; i++) pal.writeUInt16LE(banks[i >> 4]?.[i & 15] ?? backdrop, 2 * i);
const patterns = new Map([[blank.toString('hex'), 0]]);
const chunks = [blank]; // Unused map rows 28-31 display tile 0.
const expected = [];
for (const [t, {pixels, bank}] of tiles.entries()) {
  const data = Buffer.alloc(32);
  for (const [p, color] of pixels.entries()) {
    const index = closest(color, banks[bank]);
    expected.push(banks[bank][index]);
    const bit = 7 - p % 8, row = 2 * (p >> 3);
    for (let plane = 0; plane < 4; plane++) {
      if (index & (1 << plane)) data[row + (plane & 1) + (plane >> 1) * 16] |= 1 << bit;
    }
  }
  const key = data.toString('hex');
  if (!patterns.has(key)) { patterns.set(key, chunks.length); chunks.push(data); }
  map.writeUInt16LE(patterns.get(key) | bank << 10, t * 2);
}
fs.writeFileSync(file('title.chr'), Buffer.concat(chunks));
fs.writeFileSync(file('title.map'), map);
fs.writeFileSync(file('title.pal'), pal);

// Decode the on-disk files independently and check all 57,344 pixels before writing the preview.
const chr = fs.readFileSync(file('title.chr')), entries = fs.readFileSync(file('title.map'));
const cgram = fs.readFileSync(file('title.pal')), preview = Buffer.alloc(rgb.length);
for (let y = 0; y < 224; y++) for (let x = 0; x < 256; x++) {
  const t = (y >> 3) * 32 + (x >> 3), word = entries.readUInt16LE(t * 2);
  const pos = (word & 1023) * 32 + (y & 7) * 2, mask = 128 >> (x & 7);
  const id = (chr[pos] & mask ? 1 : 0) + (chr[pos + 1] & mask ? 2 : 0)
    + (chr[pos + 16] & mask ? 4 : 0) + (chr[pos + 17] & mask ? 8 : 0);
  const c = cgram.readUInt16LE(id ? ((word >> 10 & 7) * 16 + id) * 2 : 0);
  assert.equal(c, expected[t * 64 + (y & 7) * 8 + (x & 7)]);
  preview.set([expand(red(c)), expand(green(c)), expand(blue(c))], 3 * (y * 256 + x));
}
execFileSync('magick', ['-size', '256x224', '-depth', '8', 'rgb:-', 'PNG24:' + file('title-preview.png')], {input: preview});
console.log(`Verified 256x224 BG1, ${banks.length} banks, ${chunks.length} tiles including blank, ${chr.length} CHR bytes.`);
