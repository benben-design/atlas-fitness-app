// client/src/components/WorkoutShareSheet.jsx
//
// Bottom sheet that previews and shares a workout share card.
//
// Two card instances are always rendered:
//   1. Capture card  — position:fixed at top of viewport (behind backdrop, z-index 0)
//      so html2canvas gets the correct 390×693 size. Never visible to the user.
//   2. Preview card  — inside the sheet body, scaled to 74% for display only.
//
// Card types:
//   summary  — WorkoutShareCard  (always available)
//   streak   — StreakShareCard   (always available; heatmap loaded lazily on first select)
//   pr       — PRShareCard       (only when prs.length > 0)
//   photo    — PhotoWorkoutCard  (always available; user picks a photo from device)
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

import { useRef, useState, useEffect } from 'react';
import { Capacitor }       from '@capacitor/core';
import { Camera, CameraSource, CameraResultType } from '@capacitor/camera';
import { useDragDismiss }   from '../hooks/useDragDismiss.js';
import { captureCard, shareWorkout } from '../lib/shareWorkout.js';
import { fetchHeatmap }    from '../api/progress.js';
import WorkoutShareCard    from './WorkoutShareCard.jsx';
import PRShareCard         from './PRShareCard.jsx';
import StreakShareCard     from './StreakShareCard.jsx';
import PhotoWorkoutCard    from './PhotoWorkoutCard.jsx';
import styles from './WorkoutShareSheet.module.css';

// ── Constants ────────────────────────────────────────────────
const THEMES = [
  { id: 'dark',        label: 'Dark' },
  { id: 'light',       label: 'Light' },
  { id: 'transparent', label: 'Glass' },
];

const CARD_LABELS = {
  summary: 'Workout Card',
  streak:  'Streak Card',
  pr:      'PR Card',
  photo:   'Photo Card',
};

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
  const [cardType,       setCardType]       = useState('summary');
  const [theme,          setTheme]          = useState('dark');
  const [busy,           setBusy]           = useState(false);
  const [error,          setError]          = useState(null);
  const [photoUrl,       setPhotoUrl]       = useState(null);
  const [heatmapData,    setHeatmapData]    = useState(null);
  const [heatmapLoading, setHeatmapLoading] = useState(false);

  const hasPrs = prs.length > 0;

  const captureRef    = useRef(null);
  const photoInputRef = useRef(null);

  const { elementRef: sheetRef, handleRef: dragZoneRef, backdropRef } =
    useDragDismiss({ onClose });

  // Only revoke blob: URLs — data URLs from Capacitor must not be revoked
  useEffect(() => {
    return () => { if (photoUrl?.startsWith('blob:')) URL.revokeObjectURL(photoUrl); };
  }, [photoUrl]);

  // ── Card type switch — lazy-loads heatmap for streak card ────
  function handleCardType(type) {
    setCardType(type);
    if (type === 'streak' && heatmapData === null && !heatmapLoading) {
      setHeatmapLoading(true);
      fetchHeatmap()
        .then(r => r.json())
        .then(j => { if (j.success) setHeatmapData(j.data); })
        .catch(() => setHeatmapData([]))
        .finally(() => setHeatmapLoading(false));
    }
  }

  // ── Photo picker ─────────────────────────────────────────────
  // Native (Capacitor): request Photos permission then open the native picker.
  // Web: trigger the hidden file input — no permission API needed.
  async function pickPhoto() {
    if (Capacitor.isNativePlatform()) {
      try {
        const perms = await Camera.requestPermissions({ permissions: ['photos'] });
        if (perms.photos === 'denied') {
          setError('Photos access denied. Enable it in Settings.');
          return;
        }
        const photo = await Camera.getPhoto({
          source:     CameraSource.Photos,
          resultType: CameraResultType.DataUrl,
          quality:    90,
        });
        if (photo.dataUrl) setPhotoUrl(photo.dataUrl);
      } catch {
        // User cancelled the picker — do nothing
      }
    } else {
      photoInputRef.current?.click();
    }
  }

  // Web-only: file input onChange handler
  function handleFileInput(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoUrl?.startsWith('blob:')) URL.revokeObjectURL(photoUrl);
    setPhotoUrl(URL.createObjectURL(file));
    e.target.value = '';
  }

  // ── Resolve card component + props ───────────────────────────
  let CaptureCard, captureProps;

  if (hasPrs && cardType === 'pr') {
    CaptureCard  = PRShareCard;
    captureProps = { theme, date, weightUnit,
                     exerciseName: prs[0].exercise_name,
                     weightKg:     prs[0].weight_kg };
  } else if (cardType === 'streak') {
    CaptureCard  = StreakShareCard;
    captureProps = { theme, streak, heatmapData, date };
  } else if (cardType === 'photo') {
    CaptureCard  = PhotoWorkoutCard;
    captureProps = { photoUrl, duration, sets, prs, weightUnit, date };
  } else {
    CaptureCard  = WorkoutShareCard;
    captureProps = { theme, routineName, date, duration, sets, prs, streak, weightUnit };
  }

  const PreviewCard = CaptureCard;
  const isPhoto     = cardType === 'photo';
  const canCapture  = !isPhoto || !!photoUrl;

  // ── Actions ───────────────────────────────────────────────────

  async function handleShare() {
    setError(null);
    setBusy(true);
    try {
      await shareWorkout(captureRef.current);
    } catch {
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
    } catch {
      setError('Could not save the image. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────

  return (
    <>
      {/*
        ── Capture card ─────────────────────────────────────────
        Sits in-viewport at z-index 0, hidden behind the backdrop
        (z-index 200). html2canvas captures it at natural 390×693 px.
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

        {/* ── Drag zone / header ─────────────────────────────── */}
        <div ref={dragZoneRef} className={styles.dragZone}>
          <div className={styles.handle} />
          <div className={styles.sheetHeader}>
            <div className={styles.headerText}>
              <span className={styles.headerLabel}>Share</span>
              <h3 className={styles.headerTitle}>
                {CARD_LABELS[cardType] ?? 'Workout Card'}
              </h3>
            </div>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>
        </div>

        {/* ── Scrollable body ────────────────────────────────── */}
        <div className={styles.sheetBody}>

          {/* Preview card (scaled to 74%) */}
          <div className={styles.previewOuter}>
            <div className={styles.previewScale}>
              <PreviewCard {...captureProps} />
            </div>
          </div>

          {/* Photo picker — only in photo mode */}
          {isPhoto && (
            <>
              {/* Hidden file input — web fallback only */}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className={styles.photoInput}
                onChange={handleFileInput}
              />
              <button
                className={styles.photoPickBtn}
                onClick={pickPhoto}
              >
                {photoUrl ? 'Change Photo' : '+ Choose Photo'}
              </button>
            </>
          )}

          {/* Card type selector — always visible */}
          <div className={styles.cardTypeRow}>
            <button
              type="button"
              className={styles.cardTypePill}
              data-active={cardType === 'summary'}
              onClick={() => handleCardType('summary')}
            >
              Summary
            </button>
            <button
              type="button"
              className={styles.cardTypePill}
              data-active={cardType === 'streak'}
              onClick={() => handleCardType('streak')}
            >
              Streak
            </button>
            {hasPrs && (
              <button
                type="button"
                className={styles.cardTypePill}
                data-active={cardType === 'pr'}
                onClick={() => handleCardType('pr')}
              >
                PR
              </button>
            )}
            <button
              type="button"
              className={styles.cardTypePill}
              data-active={cardType === 'photo'}
              onClick={() => handleCardType('photo')}
            >
              Photo
            </button>
          </div>

          {/* Theme selector — hidden in photo mode */}
          {!isPhoto && (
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
          )}

          {/* Error */}
          {error && <p className={styles.errorMsg}>{error}</p>}

          {/* Action buttons */}
          <div className={styles.actions}>
            {isPhoto && !photoUrl ? (
              <p className={styles.photoHint}>Choose a photo above to share your workout</p>
            ) : (
              <>
                <button
                  className={styles.shareBtn}
                  onClick={handleShare}
                  disabled={busy || !canCapture}
                >
                  {busy
                    ? <span className={styles.spinnerDark} />
                    : 'SHARE WORKOUT'}
                </button>
                <button
                  className={styles.saveBtn}
                  onClick={handleSave}
                  disabled={busy || !canCapture}
                >
                  {busy
                    ? <span className={styles.spinnerLight} />
                    : 'SAVE IMAGE'}
                </button>
              </>
            )}
          </div>

        </div>
      </div>
    </>
  );
}
