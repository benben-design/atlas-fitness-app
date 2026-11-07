// mobile/scripts/make-grain.mjs
// ─────────────────────────────────────────────────────────────
// Renders the web's grain overlay tile (client/src/styles/global.css, body::after) to a PNG:
//   <svg viewBox='0 0 256 256'><filter id='n'><feTurbulence type='fractalNoise'
//     baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/></filter>
//   <rect width='100%' height='100%' filter='url(#n)'/></svg>
// The noise is the reference feTurbulence algorithm from the SVG 1.1 specification (seed 0),
// evaluated over the default filter region (-10% / 120%), with the result treated as linearRGB
// (the default color-interpolation-filters) and converted to sRGB, like a browser does.
// Output: assets/images/grain@2x.png (512 px for the 256 px tile). Run: npm run grain:make
// ─────────────────────────────────────────────────────────────
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const TILE = 256;          // CSS px (background-size: 256px 256px)
const SCALE = 2;           // pixels per CSS px in the output
const BASE_FREQ = 0.85;
const OCTAVES = 4;

// ── Reference turbulence (SVG 1.1, filters.html#feTurbulenceElement) ──
const BSize = 0x100, BM = 0xff, PerlinN = 0x1000;
const RAND_m = 2147483647, RAND_a = 16807, RAND_q = 127773, RAND_r = 2836;

const lattice = new Int32Array(BSize + BSize + 2);
const gradient = [0, 1, 2, 3].map(() => Array.from({ length: BSize + BSize + 2 }, () => [0, 0]));

function setupSeed(seed) {
  if (seed <= 0) seed = -(seed % (RAND_m - 1)) + 1;
  if (seed > RAND_m - 1) seed = RAND_m - 1;
  return seed;
}

function random(seed) {
  let result = RAND_a * (seed % RAND_q) - RAND_r * Math.trunc(seed / RAND_q);
  if (result <= 0) result += RAND_m;
  return result;
}

function init(seed) {
  seed = setupSeed(seed);
  let i, j, k;
  for (k = 0; k < 4; k++) {
    for (i = 0; i < BSize; i++) {
      lattice[i] = i;
      for (j = 0; j < 2; j++) {
        seed = random(seed);
        gradient[k][i][j] = ((seed % (BSize + BSize)) - BSize) / BSize;
      }
      const s = Math.sqrt(gradient[k][i][0] ** 2 + gradient[k][i][1] ** 2);
      gradient[k][i][0] /= s;
      gradient[k][i][1] /= s;
    }
  }
  while (--i) {
    k = lattice[i];
    seed = random(seed);
    j = seed % BSize;
    lattice[i] = lattice[j];
    lattice[j] = k;
  }
  for (i = 0; i < BSize + 2; i++) {
    lattice[BSize + i] = lattice[i];
    for (k = 0; k < 4; k++) {
      for (j = 0; j < 2; j++) gradient[k][BSize + i][j] = gradient[k][i][j];
    }
  }
}

const sCurve = t => t * t * (3 - 2 * t);
const lerp = (t, a, b) => a + t * (b - a);

function noise2(channel, vx, vy, stitch) {
  let t = vx + PerlinN;
  let bx0 = Math.trunc(t) & BM;
  let bx1 = (bx0 + 1) & BM;
  const rx0 = t - Math.trunc(t);
  const rx1 = rx0 - 1;
  t = vy + PerlinN;
  let by0 = Math.trunc(t) & BM;
  let by1 = (by0 + 1) & BM;
  const ry0 = t - Math.trunc(t);
  const ry1 = ry0 - 1;
  if (stitch) {
    if (bx0 >= stitch.wrapX) bx0 -= stitch.width;
    if (bx1 >= stitch.wrapX) bx1 -= stitch.width;
    if (by0 >= stitch.wrapY) by0 -= stitch.height;
    if (by1 >= stitch.wrapY) by1 -= stitch.height;
  }
  bx0 &= BM; bx1 &= BM; by0 &= BM; by1 &= BM;
  const i = lattice[bx0];
  const j = lattice[bx1];
  const b00 = lattice[i + by0], b10 = lattice[j + by0];
  const b01 = lattice[i + by1], b11 = lattice[j + by1];
  const sx = sCurve(rx0), sy = sCurve(ry0);
  const g = gradient[channel];
  let q = g[b00]; let u = rx0 * q[0] + ry0 * q[1];
  q = g[b10]; let v = rx1 * q[0] + ry0 * q[1];
  const a = lerp(sx, u, v);
  q = g[b01]; u = rx0 * q[0] + ry1 * q[1];
  q = g[b11]; v = rx1 * q[0] + ry1 * q[1];
  const b = lerp(sx, u, v);
  return lerp(sy, a, b);
}

function stitchedFrequency(freq, size) {
  const lo = Math.floor(size * freq) / size;
  const hi = Math.ceil(size * freq) / size;
  return freq / lo < hi / freq ? lo : hi;
}

function turbulence(channel, px, py, tileX, tileY, tileW, tileH) {
  const freqX = stitchedFrequency(BASE_FREQ, tileW);
  const freqY = stitchedFrequency(BASE_FREQ, tileH);
  const width  = Math.trunc(tileW * freqX + 0.5);
  const height = Math.trunc(tileH * freqY + 0.5);
  const stitch = {
    width,
    height,
    wrapX: Math.trunc(tileX * freqX + PerlinN + width),
    wrapY: Math.trunc(tileY * freqY + PerlinN + height),
  };
  let sum = 0;
  let vx = px * freqX;
  let vy = py * freqY;
  let ratio = 1;
  for (let octave = 0; octave < OCTAVES; octave++) {
    sum += noise2(channel, vx, vy, stitch) / ratio;   // fractalNoise
    vx *= 2; vy *= 2; ratio *= 2;
    stitch.width *= 2;
    stitch.wrapX = 2 * stitch.wrapX - PerlinN;
    stitch.height *= 2;
    stitch.wrapY = 2 * stitch.wrapY - PerlinN;
  }
  return sum;
}

// ── Render ────────────────────────────────────────────────────
init(0);

// Default filter region: x/y -10%, width/height 120% of the element's bounding box.
const REGION = { x: -0.1 * TILE, y: -0.1 * TILE, w: 1.2 * TILE, h: 1.2 * TILE };
const toByte = v => Math.round(Math.min(1, Math.max(0, v)) * 255);
const linearToSrgb = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

const size = TILE * SCALE;
const rows = [];
for (let y = 0; y < size; y++) {
  const row = Buffer.alloc(1 + size * 4);   // filter byte 0 (none) + RGBA
  for (let x = 0; x < size; x++) {
    const px = (x + 0.5) / SCALE;
    const py = (y + 0.5) / SCALE;
    const value = channel => {
      const n = turbulence(channel, px, py, REGION.x, REGION.y, REGION.w, REGION.h);
      return Math.min(1, Math.max(0, (n + 1) / 2));
    };
    const o = 1 + x * 4;
    row[o]     = toByte(linearToSrgb(value(0)));
    row[o + 1] = toByte(linearToSrgb(value(1)));
    row[o + 2] = toByte(linearToSrgb(value(2)));
    row[o + 3] = toByte(value(3));
  }
  rows.push(row);
}

// ── PNG encoding ──────────────────────────────────────────────
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = buf => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

const header = Buffer.alloc(13);
header.writeUInt32BE(size, 0);
header.writeUInt32BE(size, 4);
header[8] = 8;   // bit depth
header[9] = 6;   // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const out = new URL('../assets/images/grain@2x.png', import.meta.url);
writeFileSync(out, png);
console.log(`grain tile: ${size}x${size}, ${(png.length / 1024).toFixed(0)} KB`);
