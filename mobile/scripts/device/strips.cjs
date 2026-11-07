// mobile/scripts/device/strips.cjs
// ─────────────────────────────────────────────────────────────
// Crops horizontal regions of a PNG screenshot and stacks them in one image, with magenta
// separators, so a check can look at the relevant parts only.
//   node strips.cjs in.png out.png "x,y,w,h" ["x,y,w,h" ...]
// Reads 8-bit RGB or RGBA PNGs (what `adb exec-out screencap -p` writes). No dependencies.
// ─────────────────────────────────────────────────────────────
const fs = require('fs');
const zlib = require('zlib');

const [input, output, ...regionArgs] = process.argv.slice(2);
if (!input || !output || regionArgs.length === 0) {
  console.error('usage: node strips.cjs in.png out.png "x,y,w,h" ["x,y,w,h" ...]');
  process.exit(1);
}

// ── Decode ───────────────────────────────────────────────────
const png = fs.readFileSync(input);
const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);
const bpp = png[25] === 6 ? 4 : 3;
const stride = width * bpp;

const idat = [];
for (let p = 8; p < png.length;) {
  const len = png.readUInt32BE(p);
  if (png.toString('ascii', p + 4, p + 8) === 'IDAT') idat.push(png.subarray(p + 8, p + 8 + len));
  p += 12 + len;
}
const raw = zlib.inflateSync(Buffer.concat(idat));
const pixels = Buffer.alloc(height * stride);
let prev = Buffer.alloc(stride);
for (let y = 0; y < height; y++) {
  const filter = raw[y * (stride + 1)];
  const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
  const cur = Buffer.alloc(stride);
  for (let x = 0; x < stride; x++) {
    const a = x >= bpp ? cur[x - bpp] : 0;
    const b = prev[x];
    const c = x >= bpp ? prev[x - bpp] : 0;
    let v = line[x];
    if (filter === 1) v += a;
    else if (filter === 2) v += b;
    else if (filter === 3) v += (a + b) >> 1;
    else if (filter === 4) {
      const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
      v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    }
    cur[x] = v & 255;
  }
  cur.copy(pixels, y * stride);
  prev = cur;
}

// ── Stack the regions ────────────────────────────────────────
const SEPARATOR = 6;
const regions = regionArgs.map(r => r.split(',').map(Number));
const outWidth = Math.max(...regions.map(r => r[2]));
const outHeight = regions.reduce((sum, r) => sum + r[3], 0) + SEPARATOR * (regions.length - 1);
const rowBytes = outWidth * 3 + 1;
const rows = Buffer.alloc(outHeight * rowBytes, 0);

let oy = 0;
regions.forEach(([x0, y0, w, h], index) => {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = (y0 + y) * stride + (x0 + x) * bpp;
      const di = (oy + y) * rowBytes + 1 + x * 3;
      rows[di] = pixels[si]; rows[di + 1] = pixels[si + 1]; rows[di + 2] = pixels[si + 2];
    }
  }
  oy += h;
  if (index < regions.length - 1) {
    for (let y = 0; y < SEPARATOR; y++) {
      for (let x = 0; x < outWidth; x++) {
        const di = (oy + y) * rowBytes + 1 + x * 3;
        rows[di] = 255; rows[di + 1] = 0; rows[di + 2] = 255;
      }
    }
    oy += SEPARATOR;
  }
});

// ── Encode ───────────────────────────────────────────────────
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = buf => {
  let r = 0xffffffff;
  for (const v of buf) r = crcTable[(r ^ v) & 255] ^ (r >>> 8);
  return (r ^ 0xffffffff) >>> 0;
};
const chunk = (name, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(name), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
const header = Buffer.alloc(13);
header.writeUInt32BE(outWidth, 0); header.writeUInt32BE(outHeight, 4);
header[8] = 8; header[9] = 2;   // 8-bit RGB

fs.writeFileSync(output, Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', header),
  chunk('IDAT', zlib.deflateSync(rows)),
  chunk('IEND', Buffer.alloc(0)),
]));
console.log(`wrote ${output.split(/[\\/]/).pop()} ${outWidth}x${outHeight}`);
