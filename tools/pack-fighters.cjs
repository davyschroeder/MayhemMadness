#!/usr/bin/env node
// Run with Node 18+ and ImageMagick 7. The atlas holds one 32px row per fighter.
// Frame order: idle, run, jump, jab, heavy, special, recoil, guard.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const source = path.join(root, 'art/fighters.png');
const dest = path.join(root, 'assets');
const dimensions = execFileSync('magick', ['identify', '-format', '%wx%h', source]);
assert.equal(String(dimensions), '256x320', 'Expected 8 poses × 10 fighters');
const rgba = execFileSync('magick', [source, '-depth', '8', 'rgba:-']);
assert.equal(rgba.length, 256 * 320 * 4);
const chr = Buffer.alloc(40960), pal = Buffer.alloc(320);
const color = p => (rgba[p] >> 3) | ((rgba[p+1] >> 3) << 5) | ((rgba[p+2] >> 3) << 10);
for (let fighter = 0; fighter < 10; fighter++) {
  const palette = new Map();
  for (let frame = 0; frame < 8; frame++) {
    // Pack four 32px frames per OBJ tile row, then the remaining four 64 tiles down.
    const first = fighter * 128 + (frame & 3) * 4 + (frame >> 2) * 64;
    let visible = 0;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const p = ((fighter * 32 + y) * 256 + frame * 32 + x) * 4;
      if (!rgba[p+3]) continue;
      assert.equal(rgba[p+3], 255, 'Use binary transparency for each object');
      const c = color(p);
      if (!palette.has(c)) {
        const index = palette.size + 1;
        assert(index <= 15, 'Exceeded 15 visible colors in fighter row ' + fighter);
        palette.set(c, index);
        pal.writeUInt16LE(c, fighter * 32 + index * 2);
      }
      const tile = first + (y >> 3) * 16 + (x >> 3);
      const row = tile * 32 + (y & 7) * 2;
      for (let plane = 0; plane < 4; plane++) {
        if (palette.get(c) & (1 << plane)) {
          chr[row + (plane & 1) + (plane >> 1) * 16] |= 128 >> (x & 7);
        }
      }
      visible++;
    }
    assert(visible, 'Empty pose for fighter ' + fighter + ', frame ' + frame);
  }
}

// Reconstruct the atlas directly from the packed indexed colors and compare every pixel.
for (let y = 0; y < 320; y++) for (let x = 0; x < 256; x++) {
  const fighter = y >> 5;
  const tile = fighter * 128 + (x >= 128 ? 64 : 0) + ((y & 31) >> 3) * 16 + ((x & 127) >> 3);
  const a = tile * 32 + (y & 7) * 2, b = 128 >> (x & 7);
  const id = (chr[a] & b ? 1 : 0) | (chr[a+1] & b ? 2 : 0) |
             (chr[a+16] & b ? 4 : 0) | (chr[a+17] & b ? 8 : 0);
  const p = 4 * (y * 256 + x);
  assert.equal(!!id, !!rgba[p+3]);
  if (id) assert.equal(pal.readUInt16LE(32 * fighter + 2 * id), color(p));
}
fs.mkdirSync(dest, {recursive: true});
fs.writeFileSync(path.join(dest, 'fighters.chr'), chr);
fs.writeFileSync(path.join(dest, 'fighters.pal'), pal);
console.log('Verified 80 fighter poses and 10 OBJ palettes.');
