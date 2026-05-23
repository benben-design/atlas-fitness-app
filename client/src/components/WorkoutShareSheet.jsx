// client/src/components/WorkoutShareSheet.jsx
//
// Bottom sheet that previews and shares the WorkoutShareCard.
//
// Two WorkoutShareCard instances are rendered:
//   1. Capture card  — position:fixed at the top of the viewport (behind the
//      backdrop at z-index 0) so html2canvas gets a correct getBoundingClientRect
//      with width=390, height=693. The user never sees it.
//   2. Preview card  — inside the sheet body, scaled to 74% for display only.
//      This instance has no ref and is never passed to html2canvas.
//
// Props
//   routineName  string | null
//   date         ISO string | null
//   duration     number (seconds)
//   sets         array ({ exercise_id, exercise_name, muscle_group, reps, weight_kg })
//   prs          array ({ exercise_name, weight_kg })
//   streak       number | null
//   weightUnit   'kg' | 'lbs'
//   onClose      () => void
// ─────────────────────────────────────────────────────────────────────────────

import { useRef, useState } from 'react';
import { useDragDismiss }   from '../hooks/useDragDismiss.js';
import { captureCard, shareWorkout } from '../lib/shareWorkout.js';
import WorkoutShareCard from './WorkoutShareCard.jsx';
import PRShareCard      from './PRShareCard.jsx';
import styles from './WorkoutShareSheet.module.css';

// ── Constants ────────────────────────────────────────────────
const THEMES = [
  { id: 'dark',        label: 'Dark' },
  { id: 'light',       label: 'Light' },
  { id: 'transparent', label: 'Glass' },
];

function buildFilename() {
  return `atlas-workout-${new Date().toISOString().slice(0, 10)}.png`;
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

export default function WorkoutShareSheet({
  routineName = null,
  date        = null,
  duration    = 0,
  sets        = [],
  prs         = [],
  streak      = null,
  weightUnit  = 'kg',
  onClose,
}) {
  const [cardType, setCardType] = useState('summary');
  const [theme,    setTheme]    = useState('dark');
  const [busy,     setBusy]     = useState(false);
  const [error,    setError]    = useState(null);

  const hasPrs = prs.length > 0;

  // Ref for the capture card (full-size, hidden behind backdrop)
  const captureRef = useRef(null);

  const { elementRef: sheetRef, handleRef: dragZoneRef, backdropRef } =
    useDragDismiss({ onClose });

  // ── Card component + props ────────────────────────────────
  const isPR = hasPrs && cardType === 'pr';

  const captureProps = isPR
    ? { theme, date, weightUnit, exerciseName: prs[0].exercise_name, weightKg: prs[0].weight_kg }
    : { theme, routineName, date, duration, sets, prs, streak, weightUnit };

  const CaptureCard  = isPR ? PRShareCard      : WorkoutShareCard;
  const PreviewCard  = isPR ? PRShareCard      : WorkoutShareCard;

  // ── Actions ───────────────────────────────────────────────

  async function handleShare() {
    setError(null);
    setBusy(true);
    try {
      await shareWorkout(captureRef.current);
    } catch (err) {
      setError('Could not share. Try "Save Image" instead.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    setError(null);
    setBusy(true);
    try {
      const blob = await captureCard(captureRef.current);
      const name = buildFilename();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = name;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setError('Could not save the image. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // ─────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────

  return (
    <>
      {/*
        ── Capture card ─────────────────────────────────────────
        Sits in-viewport at z-index 0, hidden behind the backdrop
        (z-index 200). html2canvas captures it at its natural
        390×693 px size via captureRef.
      */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 0,
        pointerEvents: 'none',
      }}>
        <CaptureCard ref={captureRef} {...captureProps} />
      </div>

      {/* ── Backdrop ─────────────────────────────────────────── */}
      <div ref={backdropRef} className={styles.backdrop} onClick={onClose} />

      {/* ── Sheet ────────────────────────────────────────────── */}
      <div ref={sheetRef} className={styles.sheet}>

        {/* ── Drag zone ──────────────────────────────────────── */}
        <div ref={dragZoneRef} className={styles.dragZone}>
          <div className={styles.handle} />
          <div className={styles.sheetHeader}>
            <div className={styles.headerText}>
              <span className={styles.headerLabel}>Share</span>
              <h3 className={styles.headerTitle}>Workout Card</h3>
            </div>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>
        </div>

        {/* ── Scrollable body ────────────────────────────────── */}
        <div className={styles.sheetBody}>

          {/* Preview card (scaled to 74% for display) */}
          <div className={styles.previewOuter}>
            <div className={styles.previewScale}>
              <PreviewCard {...captureProps} />
            </div>
          </div>

          {/* Card type selector — only when PRs exist */}
          {hasPrs && (
            <div className={styles.cardTypeRow}>
              <button
                type="button"
                className={styles.cardTypePill}
                data-active={cardType === 'summary'}
                onClick={() => setCardType('summary')}
              >
                Summary
              </button>
              <button
                type="button"
                className={styles.cardTypePill}
                data-active={cardType === 'pr'}
                onClick={() => setCardType('pr')}
              >
                PR
              </button>
            </div>
          )}

          {/* Theme selector */}
          <div className={styles.themeRow}>
            {THEMES.map(t => (
              <button
                key={t.id}
                type="button"
                className={styles.themePill}
                data-active={theme === t.id}
                onClick={() => setTheme(t.id)}
              >
                <span className={styles.themeSwatch} data-id={t.id} />
                {t.label}
              </button>
            ))}
          </div>

          {/* Error */}
          {error && <p className={styles.errorMsg}>{error}</p>}

          {/* Action buttons */}
          <div className={styles.actions}>
            <button
              className={styles.shareBtn}
              onClick={handleShare}
              disabled={busy}
            >
              {busy
                ? <span className={styles.spinnerDark} />
                : 'SHARE WORKOUT'}
            </button>

            <button
              className={styles.saveBtn}
              onClick={handleSave}
              disabled={busy}
            >
              {busy
                ? <span className={styles.spinnerLight} />
                : 'SAVE IMAGE'}
            </button>
          </div>

        </div>
      </div>
    </>
  );
}
