// mobile/scripts/make-glow.mjs
// ─────────────────────────────────────────────────────────────
// Renders the loading screen's "ATLAS" text glow (client/src/App.jsx LoadingScreen) to a
// transparent PNG with headless Chrome, so the app shows the browser's exact two-layer
// text-shadow. Android clips large text shadows to the glyph bounds, so the glow cannot be
// drawn with textShadow* styles.
//   font: Barlow Condensed 900, 52px, letter-spacing 0.18em, line-height 1
//   text-shadow: 0 0 40px rgba(232,255,71,0.45), 0 0 80px rgba(232,255,71,0.18)
// The glyphs themselves are transparent: the app draws the text on top. The image is the text
// box plus PAD px on each side, at 3x. Output: assets/images/loading-brand-glow@3x.png
// Run: npm run glow:make (needs Google Chrome installed).
// ─────────────────────────────────────────────────────────────
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9334;
const SCALE = 3;
export const PAD = 100;   // CSS px around the text box; mirrored in LoadingScreen.js

const font = readFileSync(new URL(
  '../node_modules/@expo-google-fonts/barlow-condensed/900Black/BarlowCondensed_900Black.ttf', import.meta.url,
)).toString('base64');

const html = `<!doctype html><html><head><style>
  @font-face { font-family: 'Barlow Condensed'; font-weight: 900;
    src: url(data:font/ttf;base64,${font}) format('truetype'); }
  html, body { margin: 0; background: transparent; }
  #box { display: inline-block; padding: ${PAD}px; }
  #logo { font-family: 'Barlow Condensed'; font-weight: 900; font-size: 52px; line-height: 1;
    letter-spacing: 0.18em; color: transparent; white-space: nowrap;
    text-shadow: 0 0 40px rgba(232,255,71,0.45), 0 0 80px rgba(232,255,71,0.18); }
</style></head><body><div id="box"><div id="logo">ATLAS</div></div></body></html>`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'atlas-glow-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });

try {
  let targets = null;
  for (let i = 0; i < 50 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); } catch { await sleep(200); }
  }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result ?? msg.error); pending.delete(msg.id); }
  });
  const send = (method, params = {}) => new Promise(resolve => {
    pending.set(++id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 600, height: 400, deviceScaleFactor: SCALE, mobile: false });
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await send('Page.navigate', { url: `data:text/html;base64,${Buffer.from(html).toString('base64')}` });
  await sleep(1500);

  const { result } = await send('Runtime.evaluate', {
    expression: 'JSON.stringify(document.getElementById("box").getBoundingClientRect())',
    returnByValue: true,
  });
  const box = JSON.parse(result.value);
  const { data } = await send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 },
  });
  const out = new URL('../assets/images/loading-brand-glow@3x.png', import.meta.url);
  writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(`glow: ${box.width.toFixed(1)}x${box.height.toFixed(1)} css px (text ${(box.width - 2 * PAD).toFixed(1)}x${(box.height - 2 * PAD).toFixed(1)}), pad ${PAD}`);
  ws.close();
} finally {
  chrome.kill();
}
