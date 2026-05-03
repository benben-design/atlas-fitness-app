// client/src/pages/ProgressPage.jsx
import { useState, useEffect, useMemo, memo } from 'react';
import { useAuth }   from '../hooks/useAuth.jsx';
import { displayWeight, toKg } from '../lib/units.js';
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Cell,
} from 'recharts';
import {
  fetchStats,
  fetchLoggedExercises,
  fetchStrength,
  fetchGoals,
  fetchVolume,
  fetchHeatmap,
  updateWeeklyGoal,
  updateExerciseTarget,
  deleteExerciseTarget,
} from '../api/progress.js';
import styles from './ProgressPage.module.css';

// ── Helpers ──────────────────────────────────────────────────

function fmtDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Unified week-grid builder — fills empty weeks with 0
function buildWeekGrid(rows, weeks, sourceKey, valueKey) {
  const now = new Date();
  const mon = new Date(now);
  mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  mon.setHours(0, 0, 0, 0);

  const map = {};
  for (const r of rows) map[r[sourceKey]] = r[valueKey];

  const grid = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(mon);
    d.setDate(d.getDate() - i * 7);
    const key = d.toISOString().slice(0, 10);
    grid.push({ week: key, value: map[key] ?? 0 });
  }
  return grid;
}

function filterStrengthByRange(history, range) {
  if (range === 'all') return history;
  const days = range === '30d' ? 30 : 90;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return history.filter(r => new Date(r.date) >= cutoff);
}

function freqBarColor(value, goal) {
  if (value >= goal) return '#e8ff47';
  if (value > 0)     return '#3a3a55';
  return '#22223a';
}

// Returns background + optional glow for heatmap cells
function heatmapCellStyle({ count, isFuture }) {
  if (isFuture) return { background: 'transparent' };
  if (count === 0) return { background: 'var(--color-surface-2)' };
  if (count === 1) return { background: 'rgba(232,255,71,0.28)' };
  if (count === 2) return {
    background: 'rgba(232,255,71,0.58)',
    boxShadow: '0 0 5px rgba(232,255,71,0.2)',
  };
  return {
    background: 'var(--color-accent)',
    boxShadow: '0 0 8px rgba(232,255,71,0.45)',
  };
}

// ── Custom Tooltips ───────────────────────────────────────────

function FreqTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const v = payload[0].value;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{fmtDate(label)}</p>
      <p className={styles.tooltipValue}>{v} session{v !== 1 ? 's' : ''}</p>
    </div>
  );
}

function StrengthTooltip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{fmtDate(label)}</p>
      <p className={styles.tooltipValue}>{payload[0].value} {unit}</p>
    </div>
  );
}

function VolumeTooltip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{fmtDate(label)}</p>
      <p className={styles.tooltipValue}>{payload[0].value.toLocaleString()} {unit}</p>
    </div>
  );
}

// ── Consistency Heatmap ───────────────────────────────────────

const ConsistencyHeatmap = memo(function ConsistencyHeatmap({ data }) {
  const { weeks, monthLabels } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayOfWeek = (today.getDay() + 6) % 7;
    const startDay  = new Date(today);
    startDay.setDate(today.getDate() - dayOfWeek - 12 * 7);

    const map = {};
    for (const d of data) map[String(d.workout_date).slice(0, 10)] = d.session_count;

    const weeks       = [];
    const monthLabels = [];
    let prevMonth = -1;
    let d = new Date(startDay);

    for (let w = 0; w < 13; w++) {
      const week = [];
      for (let day = 0; day < 7; day++) {
        const key = d.toISOString().slice(0, 10);
        if (day === 0) {
          const m = d.getMonth();
          monthLabels.push(m !== prevMonth
            ? d.toLocaleDateString('en-US', { month: 'short' })
            : null);
          prevMonth = m;
        }
        week.push({ date: key, count: map[key] ?? 0, isFuture: d > today });
        d.setDate(d.getDate() + 1);
      }
      weeks.push(week);
    }
    return { weeks, monthLabels };
  }, [data]);

  return (
    <div className={styles.heatmapWrap}>
      <div className={styles.heatmapMonthRow}>
        <div className={styles.heatmapDayGap} />
        {weeks.map((_, wi) => (
          <div key={wi} className={styles.heatmapMonthCell}>
            {monthLabels[wi] ?? ''}
          </div>
        ))}
      </div>

      <div className={styles.heatmapBody}>
        <div className={styles.heatmapDays}>
          {['M', '', 'W', '', 'F', '', ''].map((label, i) => (
            <span key={i} className={styles.heatmapDayLabel}>{label}</span>
          ))}
        </div>
        <div className={styles.heatmapGrid}>
          {weeks.map((week, wi) => (
            <div key={wi} className={styles.heatmapWeek}>
              {week.map((cell, di) => (
                <div
                  key={di}
                  className={styles.heatmapCell}
                  style={heatmapCellStyle(cell)}
                  title={cell.isFuture ? '' : `${cell.date}: ${cell.count} workout${cell.count !== 1 ? 's' : ''}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className={styles.heatmapLegend}>
        <span className={styles.heatmapLegendLabel}>Less</span>
        {[0, 1, 2, 3].map(level => (
          <div
            key={level}
            className={styles.heatmapCell}
            style={heatmapCellStyle({ count: level, isFuture: false })}
          />
        ))}
        <span className={styles.heatmapLegendLabel}>More</span>
      </div>
    </div>
  );
});

// ── Range Toggle ──────────────────────────────────────────────

function RangeToggle({ options, value, onChange }) {
  return (
    <div className={styles.rangeToggle}>
      {options.map(opt => (
        <button
          key={opt.value}
          className={styles.rangeBtn}
          data-active={value === opt.value}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ── Editable number inline ────────────────────────────────────

function InlineEdit({ value, onSave, min = 1, max = 99 }) {
  const [editing, setEditing] = useState(false);
  const [draft,   setDraft]   = useState(value);

  useEffect(() => { setDraft(value); }, [value]);

  function commit() {
    const n = parseInt(draft, 10);
    if (!isNaN(n) && n >= min && n <= max) onSave(n);
    setEditing(false);
  }

  if (editing) {
    return (
      <span className={styles.inlineEditWrap}>
        <input
          className={styles.inlineInput}
          type="number"
          min={min}
          max={max}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false); }}
          autoFocus
        />
      </span>
    );
  }

  return (
    <button className={styles.inlineEditBtn} onClick={() => setEditing(true)}>
      {value} <span className={styles.editPen}>✎</span>
    </button>
  );
}

// ── Insight badge ─────────────────────────────────────────────

function InsightBadge({ text, positive }) {
  const cls = positive === true
    ? styles.insightPositive
    : positive === false
    ? styles.insightNegative
    : styles.insightNeutral;
  return (
    <div className={`${styles.insightBadge} ${cls}`}>
      {positive === true  && <span className={styles.insightArrow}>↑</span>}
      {positive === false && <span className={styles.insightArrow}>↓</span>}
      {text}
    </div>
  );
}

// ── Section header ────────────────────────────────────────────

function SectionHeader({ label }) {
  return (
    <div className={styles.sectionHeader}>
      <span className={styles.sectionPip} />
      <span className={styles.sectionLabel}>{label}</span>
      <span className={styles.sectionLine} />
    </div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className={styles.skeleton}>
      {[80, 220, 240, 200, 180].map((h, i) => (
        <div key={i} className={styles.skeletonBlock} style={{ height: h }} />
      ))}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────

export default function ProgressPage() {
  const { user }   = useAuth();
  const weightUnit = user?.weight_unit ?? 'kg';

  const [stats,         setStats]         = useState(null);
  const [goals,         setGoals]         = useState({ sessionsPerWeek: 3, exerciseTargets: [] });
  const [exercises,     setExercises]     = useState([]);
  const [selectedEx,    setSelectedEx]    = useState(null);
  const [strength,      setStrength]      = useState(null);
  const [volume,        setVolume]        = useState([]);
  const [heatmap,       setHeatmap]       = useState([]);
  const [loadStats,     setLoadStats]     = useState(true);
  const [loadStr,       setLoadStr]       = useState(false);
  const [targetDraft,   setTargetDraft]   = useState('');
  const [editingTarget, setEditingTarget] = useState(false);
  const [toast,         setToast]         = useState('');
  const [strengthRange, setStrengthRange] = useState('90d');
  const [volumeRange,   setVolumeRange]   = useState('8w');

  // ── Load everything on mount ──────────────────────────────────
  useEffect(() => {
    Promise.all([
      fetchStats(),
      fetchGoals(),
      fetchLoggedExercises(),
      fetchVolume(),
      fetchHeatmap(),
    ])
      .then(responses => Promise.all(responses.map(r => r.json())))
      .then(([sJson, gJson, eJson, vJson, hJson]) => {
        if (sJson.success) setStats(sJson.data);
        if (gJson.success) setGoals(gJson.data);
        if (eJson.success) {
          setExercises(eJson.data);
          if (eJson.data.length > 0) setSelectedEx(eJson.data[0]);
        }
        if (vJson.success) setVolume(vJson.data);
        if (hJson.success) setHeatmap(hJson.data);
      })
      .catch(() => {})
      .finally(() => setLoadStats(false));
  }, []);

  // ── Load strength — cancelled flag guards against stale responses
  useEffect(() => {
    if (!selectedEx) return;
    let cancelled = false;
    setLoadStr(true);
    setStrength(null);
    fetchStrength(selectedEx.id)
      .then(r => r.json())
      .then(j => { if (!cancelled && j.success) setStrength(j.data); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoadStr(false); });
    return () => { cancelled = true; };
  }, [selectedEx]);

  // Sync target draft when exercise or goals change (show in user's display unit)
  useEffect(() => {
    if (!selectedEx) return;
    const t = goals.exerciseTargets.find(t => t.exercise_id === selectedEx.id);
    setTargetDraft(t ? String(displayWeight(t.target_weight_kg, weightUnit)) : '');
    setEditingTarget(false);
  }, [selectedEx, goals.exerciseTargets, weightUnit]);

  // ── Actions ──────────────────────────────────────────────────

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  }

  async function handleWeeklyGoalSave(spw) {
    const prev = goals.sessionsPerWeek;
    setGoals(g => ({ ...g, sessionsPerWeek: spw }));
    const r = await updateWeeklyGoal(spw);
    const j = await r.json();
    if (!j.success) setGoals(g => ({ ...g, sessionsPerWeek: prev }));
    else showToast('Goal updated');
  }

  async function handleTargetSave() {
    const w = parseFloat(targetDraft);
    if (isNaN(w) || w <= 0 || !selectedEx) return;
    const r = await updateExerciseTarget(selectedEx.id, toKg(w, weightUnit));
    const j = await r.json();
    if (j.success) {
      setGoals(g => {
        const filtered = g.exerciseTargets.filter(t => t.exercise_id !== selectedEx.id);
        return { ...g, exerciseTargets: [...filtered, { exercise_id: selectedEx.id, target_weight_kg: w }] };
      });
      showToast('Target saved');
    }
    setEditingTarget(false);
  }

  async function handleTargetDelete() {
    if (!selectedEx) return;
    const r = await deleteExerciseTarget(selectedEx.id);
    const j = await r.json();
    if (j.success) {
      setGoals(g => ({
        ...g,
        exerciseTargets: g.exerciseTargets.filter(t => t.exercise_id !== selectedEx.id),
      }));
      setTargetDraft('');
      showToast('Target removed');
    }
    setEditingTarget(false);
  }

  // ── Derived data ──────────────────────────────────────────────

  const spw      = goals.sessionsPerWeek;
  const thisWeek = stats?.thisWeek   ?? 0;
  const streak   = stats?.streak     ?? 0;
  const goalMet  = thisWeek >= spw;
  const weekPct  = Math.min(100, spw > 0 ? (thisWeek / spw) * 100 : 0);

  const weeklyGrid = useMemo(
    () => stats ? buildWeekGrid(stats.weekly, 8, 'week_start', 'session_count') : [],
    [stats],
  );

  const volumeWeeks = volumeRange === '4w' ? 4 : volumeRange === '12w' ? 12 : 8;
  const volumeGrid  = useMemo(() => {
    const grid = buildWeekGrid(volume, volumeWeeks, 'week_start', 'total_volume');
    if (weightUnit === 'lbs') return grid.map(r => ({ ...r, value: Math.round(r.value * 2.20462) }));
    return grid;
  }, [volume, volumeWeeks, weightUnit]);
  const maxVol = useMemo(
    () => Math.max(0, ...volumeGrid.map(r => r.value)),
    [volumeGrid],
  );

  const currentTarget = selectedEx
    ? goals.exerciseTargets.find(t => t.exercise_id === selectedEx.id)
    : null;

  const strengthHistory = useMemo(() => (strength?.history ?? [])
    .map(r => ({ date: r.date, weight: r.max_weight_kg != null ? displayWeight(r.max_weight_kg, weightUnit) : null }))
    .filter(r => r.weight !== null),
    [strength, weightUnit],
  );

  const filteredStrength = useMemo(
    () => filterStrengthByRange(strengthHistory, strengthRange),
    [strengthHistory, strengthRange],
  );

  const pr = strength?.pr != null ? displayWeight(strength.pr, weightUnit) : null;

  const strengthDot = useMemo(() => ({ cx, cy, payload }) => {
    const isPR = pr !== null && Math.abs(payload.weight - pr) < 0.001;
    return isPR ? (
      <circle cx={cx} cy={cy} r={6} fill="#e8ff47" stroke="#0a0a0f" strokeWidth={2} />
    ) : (
      <circle cx={cx} cy={cy} r={3} fill="#e8ff47" strokeWidth={0} />
    );
  }, [pr]);

  // ── Smart insights ────────────────────────────────────────────

  const freqInsight = useMemo(() => {
    if (weeklyGrid.every(r => r.value === 0)) return null;
    const total = weeklyGrid.reduce((s, r) => s + r.value, 0);
    const avg   = total / weeklyGrid.length;
    const avgStr = Number.isInteger(Math.round(avg * 10) / 10)
      ? String(Math.round(avg))
      : (Math.round(avg * 10) / 10).toFixed(1);
    return { text: `Avg ${avgStr} sessions/week`, positive: avg >= spw ? true : null };
  }, [weeklyGrid, spw]);

  const strengthInsight = useMemo(() => {
    if (filteredStrength.length < 2) return null;
    const first = filteredStrength[0].weight;
    const last  = filteredStrength[filteredStrength.length - 1].weight;
    const diff  = Math.round((last - first) * 10) / 10;
    const label = strengthRange === '30d' ? '30 days' : strengthRange === '90d' ? '90 days' : 'all time';
    if (diff === 0) return { text: `No change in ${label}`, positive: null };
    const sign = diff > 0 ? '+' : '';
    return { text: `${sign}${diff} ${weightUnit} in ${label}`, positive: diff > 0 };
  }, [filteredStrength, strengthRange]);

  const volumeInsight = useMemo(() => {
    if (volumeGrid.every(r => r.value === 0)) return null;
    const last = volumeGrid[volumeGrid.length - 1]?.value ?? 0;
    const prev = volumeGrid[volumeGrid.length - 2]?.value ?? 0;
    if (prev === 0) return { text: 'First week of data', positive: null };
    const pct = Math.round(((last - prev) / prev) * 100);
    if (Math.abs(pct) < 2) return { text: 'Volume consistent week-over-week', positive: null };
    return {
      text: `Volume ${pct > 0 ? 'up' : 'down'} ${Math.abs(pct)}% vs last week`,
      positive: pct > 0 ? true : null,
    };
  }, [volumeGrid]);

  const consistencyInsight = useMemo(() => {
    if (heatmap.length === 0) return null;
    const met = thisWeek >= spw;
    return {
      text: met ? `Goal hit — ${thisWeek}/${spw} this week` : `${thisWeek}/${spw} sessions this week`,
      positive: met ? true : null,
    };
  }, [heatmap, thisWeek, spw]);

  // ── Render ────────────────────────────────────────────────────

  if (loadStats) {
    return (
      <div className={styles.page}>
        <h1 className={styles.pageTitle}>PROGRESS</h1>
        <Skeleton />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>PROGRESS</h1>

      {/* ── Hero stats ─────────────────────────────────────── */}
      <div className={styles.statStrip} style={{ animationDelay: '60ms' }}>
        <div className={styles.statCard}>
          <span className={`${styles.statValue} ${goalMet ? styles.statValueAccent : ''}`}>
            {thisWeek}
            <span className={styles.statSep}>/</span>
            <InlineEdit value={spw} onSave={handleWeeklyGoalSave} min={1} max={14} />
          </span>
          <span className={styles.statLabel}>This week</span>
        </div>

        <div className={styles.statDivider} />

        <div className={styles.statCard}>
          <span className={`${styles.statValue} ${streak > 0 ? styles.statValueAccent : ''}`}>
            {streak}
            <span className={styles.statUnit}>wk{streak !== 1 ? 's' : ''}</span>
          </span>
          <span className={styles.statLabel}>Streak</span>
        </div>

        <div className={styles.statDivider} />

        <div className={styles.statCard}>
          <span className={styles.statValue}>{stats?.totalSessions ?? 0}</span>
          <span className={styles.statLabel}>Total</span>
        </div>
      </div>

      {/* Weekly goal progress bar */}
      <div className={styles.weekProgressTrack}>
        <div className={styles.weekProgressBar} style={{ width: `${weekPct}%` }} />
      </div>

      {/* ── Weekly Frequency ───────────────────────────────── */}
      <SectionHeader label="Weekly Frequency" />

      <div className={styles.chartCard} style={{ animationDelay: '160ms' }}>
        {freqInsight && <InsightBadge {...freqInsight} />}
        {weeklyGrid.length === 0 ? (
          <div className={styles.emptyChart}>
            <p className={styles.emptyChartTitle}>Your consistency chart starts here</p>
            <span className={styles.emptyChartHint}>Complete a workout to see your weekly frequency</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={weeklyGrid} barSize={18} margin={{ top: 8, right: 4, left: -28, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="week"
                tickFormatter={fmtDate}
                tick={{ fill: '#8888aa', fontSize: 10, fontFamily: 'DM Sans, sans-serif' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#8888aa', fontSize: 10, fontFamily: 'DM Sans, sans-serif' }}
                axisLine={false}
                tickLine={false}
                width={36}
              />
              <Tooltip content={<FreqTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
              <ReferenceLine
                y={spw}
                stroke="#e8ff47"
                strokeDasharray="4 4"
                strokeOpacity={0.5}
                label={{ value: `Goal: ${spw}`, position: 'right', fill: '#e8ff47', fontSize: 10, fontFamily: 'DM Sans, sans-serif' }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {weeklyGrid.map((entry, i) => (
                  <Cell key={i} fill={freqBarColor(entry.value, spw)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        <p className={styles.chartHint}>Tap the goal number above to update it</p>
      </div>

      {/* ── Strength Progress ───────────────────────────────── */}
      <SectionHeader label="Strength Progress" />

      <div className={styles.chartCard} style={{ animationDelay: '220ms' }}>
        {exercises.length === 0 ? (
          <div className={styles.emptyChart}>
            <p className={styles.emptyChartTitle}>Your strength journey starts here</p>
            <span className={styles.emptyChartHint}>Log a workout to start tracking your lifts</span>
          </div>
        ) : (
          <>
            <div className={styles.chartControls}>
              <select
                className={styles.exerciseSelect}
                value={selectedEx?.id ?? ''}
                onChange={e => {
                  const ex = exercises.find(x => x.id === parseInt(e.target.value, 10));
                  setSelectedEx(ex ?? null);
                }}
              >
                {exercises.map(ex => (
                  <option key={ex.id} value={ex.id}>{ex.name}</option>
                ))}
              </select>
              <RangeToggle
                options={[
                  { value: '30d', label: '30D' },
                  { value: '90d', label: '90D' },
                  { value: 'all', label: 'All' },
                ]}
                value={strengthRange}
                onChange={setStrengthRange}
              />
            </div>

            {pr != null && (
              <div className={styles.prRow}>
                <span className={styles.prBadge}>PR</span>
                <span className={styles.prValue}>{pr} {weightUnit}</span>
                {currentTarget && (
                  <span className={styles.prTarget}>
                    Target: {displayWeight(currentTarget.target_weight_kg, weightUnit)} {weightUnit}
                    {displayWeight(currentTarget.target_weight_kg, weightUnit) <= pr && (
                      <span className={styles.prAchieved}> ✓</span>
                    )}
                  </span>
                )}
              </div>
            )}

            {!loadStr && strengthInsight && <InsightBadge {...strengthInsight} />}
            {loadStr ? (
              <div className={styles.chartLoading}><div className={styles.spinner} /></div>
            ) : filteredStrength.length === 0 ? (
              <p className={styles.emptyHint}>
                {strengthHistory.length > 0
                  ? 'No data in this range — try "All"'
                  : 'Add weight to your sets to track strength progress'}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={filteredStrength} margin={{ top: 8, right: 4, left: -28, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={fmtDate}
                    tick={{ fill: '#8888aa', fontSize: 10, fontFamily: 'DM Sans, sans-serif' }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={40}
                  />
                  <YAxis
                    tick={{ fill: '#8888aa', fontSize: 10, fontFamily: 'DM Sans, sans-serif' }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                    unit={` ${weightUnit}`}
                  />
                  <Tooltip content={<StrengthTooltip unit={weightUnit} />} />
                  {currentTarget && (
                    <ReferenceLine
                      y={displayWeight(currentTarget.target_weight_kg, weightUnit)}
                      stroke="#e8ff47"
                      strokeDasharray="4 4"
                      strokeOpacity={0.5}
                      label={{ value: 'Target', position: 'right', fill: '#e8ff47', fontSize: 10, fontFamily: 'DM Sans, sans-serif' }}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="weight"
                    stroke="#e8ff47"
                    strokeWidth={2}
                    dot={strengthDot}
                    activeDot={{ fill: '#e8ff47', r: 5, strokeWidth: 0 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            )}

            <div className={styles.targetRow}>
              {editingTarget ? (
                <div className={styles.targetEditRow}>
                  <input
                    className={styles.targetInput}
                    type="number"
                    min="1"
                    max="999"
                    step="2.5"
                    placeholder="Target weight…"
                    value={targetDraft}
                    onChange={e => setTargetDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleTargetSave(); if (e.key === 'Escape') setEditingTarget(false); }}
                    autoFocus
                  />
                  <span className={styles.targetUnit}>{weightUnit}</span>
                  <button className={styles.targetSaveBtn} onClick={handleTargetSave} disabled={!targetDraft}>Save</button>
                  {currentTarget && (
                    <button className={styles.targetDeleteBtn} onClick={handleTargetDelete}>Remove</button>
                  )}
                  <button className={styles.targetCancelBtn} onClick={() => setEditingTarget(false)}>✕</button>
                </div>
              ) : (
                <button className={styles.targetSetBtn} onClick={() => setEditingTarget(true)}>
                  {currentTarget
                    ? `Target: ${displayWeight(currentTarget.target_weight_kg, weightUnit)} ${weightUnit} — edit`
                    : '+ Set target weight'}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Weekly Volume ───────────────────────────────────── */}
      <SectionHeader label="Weekly Volume" />

      <div className={styles.chartCard} style={{ animationDelay: '280ms' }}>
        <RangeToggle
          options={[
            { value: '4w',  label: '4W'  },
            { value: '8w',  label: '8W'  },
            { value: '12w', label: '12W' },
          ]}
          value={volumeRange}
          onChange={setVolumeRange}
        />

        {volumeInsight && <InsightBadge {...volumeInsight} />}
        {volumeGrid.every(r => r.value === 0) ? (
          <div className={styles.emptyChart}>
            <p className={styles.emptyChartTitle}>Volume tracking unlocks here</p>
            <span className={styles.emptyChartHint}>Log weighted sets to see your weekly volume trend</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={volumeGrid} barSize={18} margin={{ top: 8, right: 4, left: -4, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="week"
                tickFormatter={fmtDate}
                tick={{ fill: '#8888aa', fontSize: 10, fontFamily: 'DM Sans, sans-serif' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#8888aa', fontSize: 10, fontFamily: 'DM Sans, sans-serif' }}
                axisLine={false}
                tickLine={false}
                width={44}
                tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}
              />
              <Tooltip content={<VolumeTooltip unit={weightUnit} />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {volumeGrid.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={entry.value === maxVol && maxVol > 0 ? '#e8ff47' : entry.value > 0 ? 'rgba(232,255,71,0.45)' : '#22223a'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        <p className={styles.chartHint}>Total weight × reps across all exercises</p>
      </div>

      {/* ── Consistency ─────────────────────────────────────── */}
      <SectionHeader label="Consistency" />

      <div className={styles.chartCard} style={{ animationDelay: '340ms' }}>
        {consistencyInsight && <InsightBadge {...consistencyInsight} />}
        {heatmap.length === 0 ? (
          <div className={styles.emptyChart}>
            <p className={styles.emptyChartTitle}>Build your training streak</p>
            <span className={styles.emptyChartHint}>Every session adds a tile — start yours today</span>
          </div>
        ) : (
          <ConsistencyHeatmap data={heatmap} />
        )}
      </div>

      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}
