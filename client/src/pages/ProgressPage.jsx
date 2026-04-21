// client/src/pages/ProgressPage.jsx
import { useState, useEffect, useCallback } from 'react';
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
  updateWeeklyGoal,
  updateExerciseTarget,
  deleteExerciseTarget,
} from '../api/progress.js';
import styles from './ProgressPage.module.css';

// ── Helpers ──────────────────────────────────────────────────

function formatWeek(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Build a full 8-week grid so empty weeks show as 0
function buildWeeklyGrid(rows, goalWeeks = 8) {
  const now = new Date();
  // Monday of current week
  const mon = new Date(now);
  mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  mon.setHours(0, 0, 0, 0);

  const map = {};
  for (const r of rows) {
    map[r.week_start] = r.session_count;
  }

  const grid = [];
  for (let i = goalWeeks - 1; i >= 0; i--) {
    const d = new Date(mon);
    d.setDate(d.getDate() - i * 7);
    const key = d.toISOString().slice(0, 10);
    grid.push({ week: key, sessions: map[key] ?? 0 });
  }
  return grid;
}

// ── Custom Tooltip ────────────────────────────────────────────

function FreqTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{formatWeek(label)}</p>
      <p className={styles.tooltipValue}>{payload[0].value} session{payload[0].value !== 1 ? 's' : ''}</p>
    </div>
  );
}

function StrengthTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{formatDate(label)}</p>
      <p className={styles.tooltipValue}>{payload[0].value} kg</p>
    </div>
  );
}

// ── Editable number inline ───────────────────────────────────

function InlineEdit({ value, onSave, min = 1, max = 99, suffix = '' }) {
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
        {suffix && <span className={styles.inlineSuffix}>{suffix}</span>}
      </span>
    );
  }

  return (
    <button className={styles.inlineEditBtn} onClick={() => setEditing(true)}>
      {value}{suffix} <span className={styles.editPen}>✎</span>
    </button>
  );
}

// ── Section header ───────────────────────────────────────────

function SectionHeader({ label }) {
  return (
    <div className={styles.sectionHeader}>
      <span className={styles.sectionLabel}>{label}</span>
      <span className={styles.sectionLine} />
    </div>
  );
}

// ── Skeleton ─────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className={styles.skeleton}>
      {[160, 240, 200].map((w, i) => (
        <div key={i} className={styles.skeletonBlock} style={{ width: w }} />
      ))}
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────

export default function ProgressPage() {
  const [stats,      setStats]      = useState(null);
  const [goals,      setGoals]      = useState({ sessionsPerWeek: 3, exerciseTargets: [] });
  const [exercises,  setExercises]  = useState([]);
  const [selectedEx, setSelectedEx] = useState(null);
  const [strength,   setStrength]   = useState(null);
  const [loadStats,  setLoadStats]  = useState(true);
  const [loadStr,    setLoadStr]    = useState(false);
  const [targetDraft, setTargetDraft] = useState('');
  const [editingTarget, setEditingTarget] = useState(false);
  const [toast,      setToast]      = useState('');

  // ── Load stats + goals + logged exercises ───────────────────
  useEffect(() => {
    Promise.all([fetchStats(), fetchGoals(), fetchLoggedExercises()])
      .then(([sRes, gRes, eRes]) =>
        Promise.all([sRes.json(), gRes.json(), eRes.json()])
      )
      .then(([sJson, gJson, eJson]) => {
        if (sJson.success) setStats(sJson.data);
        if (gJson.success) setGoals(gJson.data);
        if (eJson.success) {
          setExercises(eJson.data);
          if (eJson.data.length > 0) setSelectedEx(eJson.data[0]);
        }
      })
      .catch(() => {})
      .finally(() => setLoadStats(false));
  }, []);

  // ── Load strength data when exercise changes ────────────────
  useEffect(() => {
    if (!selectedEx) return;
    setLoadStr(true);
    setStrength(null);
    fetchStrength(selectedEx.id)
      .then(r => r.json())
      .then(j => { if (j.success) setStrength(j.data); })
      .catch(() => {})
      .finally(() => setLoadStr(false));
  }, [selectedEx]);

  // Sync target draft when exercise or goals change
  useEffect(() => {
    if (!selectedEx) return;
    const t = goals.exerciseTargets.find(t => t.exercise_id === selectedEx.id);
    setTargetDraft(t ? String(t.target_weight_kg) : '');
    setEditingTarget(false);
  }, [selectedEx, goals.exerciseTargets]);

  // ── Actions ─────────────────────────────────────────────────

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
    const r = await updateExerciseTarget(selectedEx.id, w);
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

  // ── Derived data ─────────────────────────────────────────────

  const weeklyGrid = stats ? buildWeeklyGrid(stats.weekly, 8) : [];
  const spw        = goals.sessionsPerWeek;
  const thisWeek   = stats?.thisWeek ?? 0;
  const streak     = stats?.streak ?? 0;

  const currentTarget = selectedEx
    ? goals.exerciseTargets.find(t => t.exercise_id === selectedEx.id)
    : null;

  const strengthHistory = (strength?.history ?? []).map(r => ({
    date:   r.date,
    weight: r.max_weight_kg != null ? parseFloat(r.max_weight_kg) : null,
  })).filter(r => r.weight !== null);

  const pr = strength?.pr != null ? parseFloat(strength.pr) : null;

  // ── Render ───────────────────────────────────────────────────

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

      {/* ── Stat strip ─────────────────────────────────────── */}
      <div className={styles.statStrip}>
        <div className={styles.statCard}>
          <span className={styles.statValue}>
            {thisWeek}
            <span className={styles.statSep}>/</span>
            <InlineEdit
              value={spw}
              onSave={handleWeeklyGoalSave}
              min={1}
              max={14}
            />
          </span>
          <span className={styles.statLabel}>This week</span>
        </div>

        <div className={styles.statDivider} />

        <div className={styles.statCard}>
          <span className={styles.statValue}>
            {streak}
            <span className={styles.statUnit}>wk{streak !== 1 ? 's' : ''}</span>
          </span>
          <span className={styles.statLabel}>Streak</span>
        </div>

        <div className={styles.statDivider} />

        <div className={styles.statCard}>
          <span className={styles.statValue}>{stats?.totalSessions ?? 0}</span>
          <span className={styles.statLabel}>Total sessions</span>
        </div>
      </div>

      {/* ── Frequency chart ────────────────────────────────── */}
      <SectionHeader label="Weekly Frequency" />

      <div className={styles.chartCard}>
        {weeklyGrid.length === 0 ? (
          <p className={styles.emptyHint}>No sessions logged yet</p>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={weeklyGrid} barSize={18} margin={{ top: 8, right: 4, left: -28, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="week"
                tickFormatter={formatWeek}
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
              <Bar dataKey="sessions" radius={[4, 4, 0, 0]}>
                {weeklyGrid.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={entry.sessions >= spw ? '#e8ff47' : entry.sessions > 0 ? '#3a3a55' : '#22223a'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        <p className={styles.chartHint}>
          Tap the target number above to change your weekly goal
        </p>
      </div>

      {/* ── Strength chart ─────────────────────────────────── */}
      <SectionHeader label="Strength Progress" />

      <div className={styles.chartCard}>
        {/* Exercise selector */}
        {exercises.length === 0 ? (
          <p className={styles.emptyHint}>Log workouts to track strength progress</p>
        ) : (
          <>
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

            {/* PR badge */}
            {pr != null && (
              <div className={styles.prRow}>
                <span className={styles.prBadge}>PR</span>
                <span className={styles.prValue}>{pr} kg</span>
                {currentTarget && (
                  <span className={styles.prTarget}>
                    Target: {currentTarget.target_weight_kg} kg
                    {parseFloat(currentTarget.target_weight_kg) <= pr && (
                      <span className={styles.prAchieved}> ✓</span>
                    )}
                  </span>
                )}
              </div>
            )}

            {/* Chart */}
            {loadStr ? (
              <div className={styles.chartLoading}>
                <div className={styles.spinner} />
              </div>
            ) : strengthHistory.length === 0 ? (
              <p className={styles.emptyHint}>No weighted sets logged for this exercise</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={strengthHistory} margin={{ top: 8, right: 4, left: -28, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatDate}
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
                    unit=" kg"
                  />
                  <Tooltip content={<StrengthTooltip />} />
                  {currentTarget && (
                    <ReferenceLine
                      y={parseFloat(currentTarget.target_weight_kg)}
                      stroke="#e8ff47"
                      strokeDasharray="4 4"
                      strokeOpacity={0.5}
                      label={{ value: `Target`, position: 'right', fill: '#e8ff47', fontSize: 10, fontFamily: 'DM Sans, sans-serif' }}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="weight"
                    stroke="#e8ff47"
                    strokeWidth={2}
                    dot={{ fill: '#e8ff47', r: 3, strokeWidth: 0 }}
                    activeDot={{ fill: '#e8ff47', r: 5, strokeWidth: 0 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            )}

            {/* Target editor */}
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
                  <span className={styles.targetUnit}>kg</span>
                  <button className={styles.targetSaveBtn} onClick={handleTargetSave} disabled={!targetDraft}>Save</button>
                  {currentTarget && (
                    <button className={styles.targetDeleteBtn} onClick={handleTargetDelete}>Remove</button>
                  )}
                  <button className={styles.targetCancelBtn} onClick={() => setEditingTarget(false)}>✕</button>
                </div>
              ) : (
                <button className={styles.targetSetBtn} onClick={() => setEditingTarget(true)}>
                  {currentTarget ? `Target: ${currentTarget.target_weight_kg} kg — edit` : '+ Set target weight'}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}
