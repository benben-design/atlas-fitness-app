// client/scripts/generate-brand-assets.mjs
// ─────────────────────────────────────────────────────────────
// Builds the SOURCE app-icon + splash artwork for @capacitor/assets,
// derived from the real Atlas logo (public/assets/square-logo.png).
// Output lands in client/assets/ ; @capacitor/assets then expands those
// into every store-required size (run `npx capacitor-assets generate`).
//
//   • App icon  → the torso SYMBOL only (text is illegible at icon sizes),
//                 re-centred with even padding on the brand background.
//   • Splash    → the full logo (symbol + ATLAS wordmark), centred.
//
// Re-run after editing the logo:  node scripts/generate-brand-assets.mjs
// ─────────────────────────────────────────────────────────────
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root   = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOGO   = join(root, 'public', 'assets', 'square-logo.png');
const outDir = join(root, 'assets');

// Brand background of the logo art (sampled from square-logo.png).
const BG = { r: 10, g: 13, b: 22, alpha: 1 };

// Bounding box of the torso symbol within the 2048×2048 logo (excludes the
// ATLAS wordmark below it). Tuned by inspection — adjust if the logo changes.
const SYMBOL = { left: 540, top: 270, width: 970, height: 980 };

await mkdir(outDir, { recursive: true });

// ── App icon: symbol only, padded, on brand background ───────
const symbol = await sharp(LOGO).extract(SYMBOL).toBuffer();
await sharp(symbol)
  .extend({ top: 160, bottom: 160, left: 165, right: 165, background: BG })
  .resize(1024, 1024)
  .png()
  .toFile(join(outDir, 'icon-only.png'));
console.log('✓ icon-only.png  (1024×1024) — symbol on brand bg');

// ── Splash: full logo centred on a 2732 brand canvas ─────────
const logo = await sharp(LOGO).resize(1900, 1900, { fit: 'contain', background: BG }).toBuffer();
const splash = await sharp({
  create: { width: 2732, height: 2732, channels: 4, background: BG },
})
  .composite([{ input: logo, gravity: 'centre' }])
  .png()
  .toBuffer();

await sharp(splash).toFile(join(outDir, 'splash.png'));
await sharp(splash).toFile(join(outDir, 'splash-dark.png'));
console.log('✓ splash.png / splash-dark.png  (2732×2732) — full logo centred');

console.log(`\nDone → ${outDir}`);
