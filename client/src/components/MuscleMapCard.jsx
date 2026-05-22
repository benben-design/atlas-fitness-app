// client/src/components/MuscleMapCard.jsx
//
// Fixed 390×693 share card showing a front + back body silhouette.
// Muscle groups worked in this session are highlighted in the accent colour;
// intensity is proportional to volume (weight × reps) relative to the
// highest-volume group.  Unworked groups render in a muted base colour.
//
// Same theme + forwardRef contract as WorkoutShareCard.
// Props: theme, routineName, date, sets, weightUnit
//   (duration / prs / streak are accepted but ignored — API compat)
// ─────────────────────────────────────────────────────────────────────────────

import { forwardRef, useMemo } from 'react';
import styles from './MuscleMapCard.module.css';

// ── Theme system ─────────────────────────────────────────────
const THEMES = {
  dark: {
    palette: {
      '--card-bg':      '#0a0a0f',
      '--card-surface': '#12121a',
      '--card-border':  '#2a2a3d',
      '--card-text':    '#f0f0f5',
      '--card-muted':   '#8888aa',
      '--card-accent':  '#e8ff47',
    },
    svgBody:      '#0d0d1a',  // silhouette base
    svgBase:      '#1e1e30',  // unworked muscle regions
    svgHighlight: '#e8ff47',  // worked muscle fill
  },
  light: {
    palette: {
      '--card-bg':      '#f4f4ef',
      '--card-surface': '#ffffff',
      '--card-border':  '#dcdcd4',
      '--card-text':    '#0a0a0f',
      '--card-muted':   '#72728a',
      '--card-accent':  '#8fa000',
    },
    svgBody:      '#d2d2ca',
    svgBase:      '#bdbdb4',
    svgHighlight: '#8fa000',
  },
  transparent: {
    palette: {
      '--card-bg':      'rgba(10, 10, 15, 0.74)',
      '--card-surface': 'rgba(18, 18, 26, 0.58)',
      '--card-border':  'rgba(255, 255, 255, 0.13)',
      '--card-text':    '#f0f0f5',
      '--card-muted':   'rgba(240, 240, 245, 0.52)',
      '--card-accent':  '#e8ff47',
    },
    svgBody:      '#0c0c1c',
    svgBase:      '#1c1c2e',
    svgHighlight: '#e8ff47',
  },
};

// ── Muscle normalizer ─────────────────────────────────────────
// Maps raw DB muscle_group strings → canonical keys for FRONT/BACK_REGIONS
function normalizeMuscle(m) {
  const s = m.toLowerCase();
  if (s.includes('chest'))                           return 'chest';
  if (s.includes('trap'))                            return 'traps';
  if (s.includes('back') || s.includes('lat'))      return 'back';
  if (s.includes('shoulder') || s.includes('delt')) return 'shoulders';
  if (s.includes('bicep'))                           return 'biceps';
  if (s.includes('tricep'))                          return 'triceps';
  if (s.includes('forearm'))                         return 'forearms';
  if (s.includes('abs') || s.includes('core'))      return 'abs';
  if (s.includes('quad'))                            return 'quads';
  if (s.includes('hamstring'))                       return 'hamstrings';
  if (s.includes('glute'))                           return 'glutes';
  if (s.includes('calf') || s.includes('calve'))    return 'calves';
  return null;
}

// ── SVG shape data — viewBox "0 0 100 200" ───────────────────
//
// BODY_SHAPES: complete human silhouette rendered first in svgBody (darkest)
// FRONT/BACK_REGIONS: muscle-specific shapes overlaid on top

const BODY_SHAPES = [
  // Head
  { t: 'circle',  cx: 50,  cy: 13,  r: 11 },
  // Neck
  { t: 'rect',    x: 45,   y: 24,   w: 10,  h: 8,  rx: 3 },
  // Torso (tapered, shoulder-width → waist-width)
  { t: 'polygon', points: '32,27 68,27 64,92 36,92' },
  // Shoulder blobs (bridge torso ↔ upper arm)
  { t: 'ellipse', cx: 22,  cy: 36,  rx: 12, ry: 7 },
  { t: 'ellipse', cx: 78,  cy: 36,  rx: 12, ry: 7 },
  // Upper arms
  { t: 'rect',    x: 13,   y: 34,   w: 12,  h: 36, rx: 5 },
  { t: 'rect',    x: 75,   y: 34,   w: 12,  h: 36, rx: 5 },
  // Forearms
  { t: 'rect',    x: 14,   y: 70,   w: 10,  h: 24, rx: 5 },
  { t: 'rect',    x: 76,   y: 70,   w: 10,  h: 24, rx: 5 },
  // Hands
  { t: 'ellipse', cx: 19,  cy: 99,  rx: 5,  ry: 3.5 },
  { t: 'ellipse', cx: 81,  cy: 99,  rx: 5,  ry: 3.5 },
  // Hip / pelvis
  { t: 'rect',    x: 31,   y: 90,   w: 38,  h: 18, rx: 4 },
  // Thighs
  { t: 'rect',    x: 32,   y: 106,  w: 16,  h: 50, rx: 6 },
  { t: 'rect',    x: 52,   y: 106,  w: 16,  h: 50, rx: 6 },
  // Lower legs
  { t: 'rect',    x: 34,   y: 154,  w: 12,  h: 38, rx: 6 },
  { t: 'rect',    x: 54,   y: 154,  w: 12,  h: 38, rx: 6 },
  // Feet
  { t: 'ellipse', cx: 40,  cy: 196, rx: 10, ry: 4 },
  { t: 'ellipse', cx: 60,  cy: 196, rx: 10, ry: 4 },
];

// Front-view muscle regions
const FRONT_REGIONS = {
  shoulders: [
    { t: 'ellipse', cx: 22, cy: 36, rx: 10,  ry: 5.5 },
    { t: 'ellipse', cx: 78, cy: 36, rx: 10,  ry: 5.5 },
  ],
  chest: [
    { t: 'rect', x: 35, y: 31, w: 30, h: 22, rx: 3 },
  ],
  biceps: [
    { t: 'rect', x: 14, y: 36, w: 10, h: 32, rx: 4 },
    { t: 'rect', x: 76, y: 36, w: 10, h: 32, rx: 4 },
  ],
  forearms: [
    { t: 'rect', x: 15, y: 68, w:  9, h: 22, rx: 3 },
    { t: 'rect', x: 76, y: 68, w:  9, h: 22, rx: 3 },
  ],
  abs: [
    { t: 'rect', x: 37, y: 53, w: 26, h: 34, rx: 3 },
  ],
  quads: [
    { t: 'rect', x: 33, y: 108, w: 13, h: 44, rx: 4 },
    { t: 'rect', x: 54, y: 108, w: 13, h: 44, rx: 4 },
  ],
  calves: [
    { t: 'rect', x: 35, y: 156, w: 10, h: 32, rx: 4 },
    { t: 'rect', x: 55, y: 156, w: 10, h: 32, rx: 4 },
  ],
};

// Back-view muscle regions
const BACK_REGIONS = {
  traps: [
    { t: 'polygon', points: '37,29 63,29 59,45 41,45' },
  ],
  back: [
    { t: 'rect', x: 35, y: 45, w: 30, h: 42, rx: 3 },
  ],
  shoulders: [
    { t: 'ellipse', cx: 22, cy: 36, rx: 10,  ry: 5.5 },
    { t: 'ellipse', cx: 78, cy: 36, rx: 10,  ry: 5.5 },
  ],
  triceps: [
    { t: 'rect', x: 14, y: 36, w: 10, h: 32, rx: 4 },
    { t: 'rect', x: 76, y: 36, w: 10, h: 32, rx: 4 },
  ],
  forearms: [
    { t: 'rect', x: 15, y: 68, w:  9, h: 22, rx: 3 },
    { t: 'rect', x: 76, y: 68, w:  9, h: 22, rx: 3 },
  ],
  glutes: [
    { t: 'rect', x: 33, y: 91, w: 34, h: 14, rx: 3 },
  ],
  hamstrings: [
    { t: 'rect', x: 33, y: 108, w: 13, h: 44, rx: 4 },
    { t: 'rect', x: 54, y: 108, w: 13, h: 44, rx: 4 },
  ],
  calves: [
    { t: 'rect', x: 35, y: 156, w: 10, h: 32, rx: 4 },
    { t: 'rect', x: 55, y: 156, w: 10, h: 32, rx: 4 },
  ],
};

// ── SVG shape element ─────────────────────────────────────────
function Sh({ s, fill, fillOpacity }) {
  const p = { fill, fillOpacity };
  if (s.t === 'circle')  return <circle  {...p} cx={s.cx} cy={s.cy} r={s.r} />;
  if (s.t === 'rect')    return <rect    {...p} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx ?? 0} />;
  if (s.t === 'ellipse') return <ellipse {...p} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} />;
  if (s.t === 'polygon') return <polygon {...p} points={s.points} />;
  return null;
}

// ── Body silhouette ───────────────────────────────────────────
function Silhouette({ label, regions, worked, svgBody, svgBase, svgHighlight }) {
  return (
    <div className={styles.silhouetteCol}>
      <span className={styles.silhouetteLabel}>{label}</span>
      <svg viewBox="0 0 100 200" className={styles.silhouetteSvg}>
        {/* Full body silhouette base */}
        {BODY_SHAPES.map((s, i) => (
          <Sh key={i} s={s} fill={svgBody} fillOpacity={1} />
        ))}
        {/* Muscle region overlays */}
        {Object.entries(regions).map(([muscle, shapes]) => {
          const intensity = worked[muscle];
          const isWorked  = intensity != null;
          return shapes.map((s, i) => (
            <Sh
              key={`${muscle}-${i}`}
              s={s}
              fill={isWorked ? svgHighlight : svgBase}
              fillOpacity={isWorked ? 0.3 + intensity * 0.7 : 1}
            />
          ));
        })}
      </svg>
    </div>
  );
}

// ── Helper ────────────────────────────────────────────────────
function formatDate(raw) {
  const d = raw ? new Date(raw) : new Date();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

const MuscleMapCard = forwardRef(function MuscleMapCard(
  {
    theme       = 'dark',
    routineName = null,
    date        = null,
    sets        = [],
    // duration / prs / streak accepted but unused — kept for API compat
  },
  ref
) {
  const { palette, svgBody, svgBase, svgHighlight } = THEMES[theme] ?? THEMES.dark;

  // Normalised intensity per muscle (0–1, where 1 = highest volume in session)
  const worked = useMemo(() => {
    const vol = {};
    for (const s of sets) {
      if (!s.muscle_group) continue;
      const key = normalizeMuscle(s.muscle_group);
      if (!key) continue;
      // bodyweight sets counted by reps; loaded sets counted weight × reps
      vol[key] = (vol[key] ?? 0) + (s.weight_kg ? s.weight_kg * (s.reps ?? 1) : (s.reps ?? 1));
    }
    const maxVol = Math.max(...Object.values(vol), 1);
    return Object.fromEntries(Object.entries(vol).map(([m, v]) => [m, v / maxVol]));
  }, [sets]);

  const workedLabels = Object.keys(worked);

  // ─────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────

  return (
    <div ref={ref} className={styles.card} style={palette}>

      {/* ── Scan-grid texture ────────────────────────────── */}
      <div className={styles.gridTexture} />

      {/* ── Lime corner ─────────────────────────────────── */}
      <div className={styles.cornerAccent} />

      {/* ── Header ──────────────────────────────────────── */}
      <div className={styles.header}>
        <span className={styles.brand}>ATLAS</span>
        <span className={styles.headerDate}>{formatDate(date)}</span>
      </div>

      {/* ── Accent rule ─────────────────────────────────── */}
      <div className={styles.accentLine} />

      {/* ── Title ───────────────────────────────────────── */}
      <div className={styles.titleSection}>
        <div className={styles.titleMain}>{'MUSCLES\nWORKED'}</div>
        {routineName && <div className={styles.titleSub}>{routineName}</div>}
      </div>

      {/* ── Silhouettes ─────────────────────────────────── */}
      <div className={styles.silhouettesRow}>
        <Silhouette
          label="FRONT"
          regions={FRONT_REGIONS}
          worked={worked}
          svgBody={svgBody}
          svgBase={svgBase}
          svgHighlight={svgHighlight}
        />
        <Silhouette
          label="BACK"
          regions={BACK_REGIONS}
          worked={worked}
          svgBody={svgBody}
          svgBase={svgBase}
          svgHighlight={svgHighlight}
        />
      </div>

      {/* ── Push bottom content down ─────────────────────── */}
      <div className={styles.spacer} />

      {/* ── Worked muscle tags ───────────────────────────── */}
      {workedLabels.length > 0 && (
        <div className={styles.muscleTags}>
          {workedLabels.map(m => (
            <span key={m} className={styles.muscleTag}>{m}</span>
          ))}
        </div>
      )}

      {/* ── Watermark ────────────────────────────────────── */}
      <div className={styles.watermark}>
        <div className={styles.watermarkDot} />
        <span className={styles.watermarkText}>Atlas Fitness</span>
        <div className={styles.watermarkDot} />
      </div>

    </div>
  );
});

export default MuscleMapCard;
