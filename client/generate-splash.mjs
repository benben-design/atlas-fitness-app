// generate-splash.mjs
// Generates Atlas splash screens: #0a0a0f base + subtle lime dot grid + logo centred.
// Run from client/: node generate-splash.mjs

import sharp from './node_modules/sharp/lib/index.js';
import { createRequire } from 'module';
import fs   from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);

const LOGO_PATH      = './public/assets/circle-logo.png'; // transparent outside the circle
const RES_DIR        = './android/app/src/main/res';
const BG             = '#0a0a0f';
const DOT_COLOR      = 'rgba(232,255,71,0.11)';  // very subtle lime tint

// Walk res/ and collect every splash.png
function findSplashes(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory())               findSplashes(full, out);
    else if (e.name === 'splash.png')  out.push(full);
  }
  return out;
}

function dotPatternSVG(w, h) {
  const spacing = Math.round(Math.min(w, h) / 22);
  const r       = Math.max(2, Math.round(spacing * 0.13));
  let paths = '';
  for (let y = spacing; y < h - spacing / 2; y += spacing) {
    for (let x = spacing; x < w - spacing / 2; x += spacing) {
      paths += `<circle cx="${x}" cy="${y}" r="${r}" fill="${DOT_COLOR}"/>`;
    }
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${paths}</svg>`
  );
}

async function processSplash(filePath) {
  // Get dimensions of this particular generated splash
  const meta = await sharp(filePath).metadata();
  const W = meta.width, H = meta.height;

  // Logo size: 34% of the shortest side — circle logo needs more breathing room
  const logoSize = Math.round(Math.min(W, H) * 0.34);
  const logoLeft = Math.round((W - logoSize) / 2);
  const logoTop  = Math.round((H - logoSize) / 2);

  // Resize logo and hard-clip to a circle so no square bounding box bleeds through
  const half = Math.floor(logoSize / 2);
  const circleMask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${logoSize}" height="${logoSize}">
      <circle cx="${half}" cy="${half}" r="${half}" fill="white"/>
    </svg>`
  );
  const resizedLogo = await sharp(LOGO_PATH)
    .resize(logoSize, logoSize, { fit: 'contain', background: { r:0, g:0, b:0, alpha:0 } })
    .ensureAlpha()
    .toBuffer();
  const logoBuf = await sharp(resizedLogo)
    .composite([{ input: circleMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  // Build: dark background → logo → dot grid (dots on top so they're uniform everywhere)
  const result = await sharp({
    create: { width: W, height: H, channels: 4,
               background: { r:10, g:10, b:15, alpha:255 } }
  })
    .composite([
      { input: logoBuf, left: logoLeft, top: logoTop, blend: 'over' },
      { input: dotPatternSVG(W, H), blend: 'over' },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();

  fs.writeFileSync(filePath, result);
  console.log(`  ✓ ${path.relative('.', filePath)}  ${W}×${H}`);
}

// ── Main ──────────────────────────────────────────────────────
const splashes = findSplashes(RES_DIR);
console.log(`Processing ${splashes.length} splash files…\n`);

for (const f of splashes) {
  await processSplash(f);
}

console.log('\nDone. Rebuild in Android Studio.');
