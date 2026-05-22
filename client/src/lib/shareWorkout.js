// client/src/lib/shareWorkout.js
//
// Two exports:
//
//   captureCard(node, scale?)
//     Renders a mounted DOM node to a high-res PNG Blob via html2canvas.
//     The node must already be in the document (mounted and visible or
//     off-screen via position:fixed / visibility:hidden).
//     Returns Promise<Blob>.
//
//   shareWorkout(node, options?)
//     Captures the card, then tries each share path in order:
//       1. Capacitor Share plugin  — when running inside the native iOS/Android
//          app; receives the image as a base64 data URI.
//       2. Web Share API (files)   — browser fallback on iOS Safari 15+ and
//          Android Chrome; opens the OS share sheet.
//       3. PNG download            — desktop / any browser that supports neither.
//     Returns Promise<void>.
//
//   options: { filename?: string, scale?: number }
// ─────────────────────────────────────────────────────────────────────────────

import html2canvas        from 'html2canvas';
import { Capacitor }      from '@capacitor/core';
import { Share }          from '@capacitor/share';

// 3× turns the 390×693 card into 1170×2079 px — above 1080p, Instagram-ready.
const DEFAULT_SCALE = 3;

function buildFilename() {
  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  return `atlas-workout-${date}.png`;
}

// Capacitor Share requires a base64 data URI, not a raw Blob.
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader  = new FileReader();
    reader.onload  = () => resolve(/** @type {string} */ (reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob); // resolves to "data:image/png;base64,..."
  });
}

// ── Capture ───────────────────────────────────────────────────

export async function captureCard(node, scale = DEFAULT_SCALE) {
  if (!node) throw new Error('captureCard: ref not attached — card node is null');

  const canvas = await html2canvas(node, {
    scale,
    backgroundColor: null, // let the card's own CSS background render through
    useCORS: true,          // allow cross-origin images if any avatar PNGs are loaded
    logging: false,
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('html2canvas: toBlob returned null'))),
      'image/png'
    );
  });
}

// ── Share / download ──────────────────────────────────────────

export async function shareWorkout(node, { filename, scale } = {}) {
  const name = filename ?? buildFilename();
  const blob = await captureCard(node, scale);

  // ── Path 1: Capacitor native share (iOS / Android app) ───────
  // isNativePlatform() is false when running in a regular browser,
  // so this block is never entered during web development.
  if (Capacitor.isNativePlatform()) {
    const base64 = await blobToBase64(blob);
    await Share.share({
      title:       'My Atlas Workout',
      files:       [base64],
      dialogTitle: 'Share your workout',
    });
    return;
  }

  // ── Path 2: Web Share API with file support ───────────────────
  // True on iOS Safari 15+ and Android Chrome in browser mode —
  // opens the OS share sheet (Instagram Stories, WhatsApp, Photos…).
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'My Atlas Workout' });
      return;
    } catch (err) {
      // AbortError = user dismissed the sheet — stop silently.
      // Any other error falls through to the download path.
      if (err.name === 'AbortError') return;
    }
  }

  // ── Path 3: PNG download (desktop + unsupported browsers) ─────
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href          = url;
    a.download      = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    // Delay revoke — some browsers need a moment to start the download.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
