// client/src/pages/MyWorkoutsPage.jsx
import { useState, useEffect } from 'react';
import { Play, MoreHorizontal, Plus, CheckCircle, Zap } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useRoutines }         from '../hooks/useRoutines.js';
import { useAuth }             from '../hooks/useAuth.jsx';
import { fetchTemplates, fetchRoutine } from '../api/routines.js';
import GenerateRoutineSheet    from '../components/GenerateRoutineSheet.jsx';
import PaywallSheet            from '../components/PaywallSheet.jsx';
import LogAsDoneSheet          from '../components/LogAsDoneSheet.jsx';
import WorkoutSummaryOverlay   from '../components/WorkoutSummaryOverlay.jsx';
import styles                  from './MyWorkoutsPage.module.css';

// ─────────────────────────────────────────────────────────────
// Skeleton
// ─────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <>
      {[0, 1, 2].map(i => (
        <div key={i} className={styles.skeletonCard}>
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonLineShort} />
        </div>
      ))}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// WorkoutCard
// ─────────────────────────────────────────────────────────────

function WorkoutCard({ routine, onOpen, onStart, onLogAsDone, logAsDoneLoadingId, onDuplicate, onDelete }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [starting, setStarting] = useState(false);

  const estMins = routine.item_count > 0
    ? Math.max(5, Math.round(routine.item_count * 4 / 5) * 5) + 15
    : null;

  const updatedDate = routine.updated_at
    ? new Date(routine.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    : null;

  async function handleStart(e) {
    e.stopPropagation();
    setStarting(true);
    await onStart(routine.id);
    setStarting(false);
  }

  function handleLogAsDone(e) {
    e.stopPropagation();
    onLogAsDone(routine.id);
  }

  return (
    <div className={styles.card} onClick={() => onOpen(routine.id)}>

      <div className={styles.cardBody}>
        <h3 className={styles.cardName}>{routine.name}</h3>
        {routine.description && (
          <p className={styles.cardDesc}>{routine.description}</p>
        )}
        <div className={styles.cardMeta}>
          <span className={styles.cardCount}>
            {routine.item_count} {routine.item_count === 1 ? 'exercise' : 'exercises'}
          </span>
          {estMins && <span className={styles.cardDuration}>~{estMins} min</span>}
          {updatedDate && <span className={styles.cardUpdated}>{updatedDate}</span>}
        </div>
      </div>

      {/* ── Start + log + menu — right side ───────────────── */}
      <div className={styles.cardActions} onClick={e => e.stopPropagation()}>
        <button
          className={styles.startBtn}
          onClick={handleStart}
          disabled={starting || routine.item_count === 0}
          aria-label="Start workout"
        >
          {starting ? '···' : <><Play size={13} strokeWidth={2.5} /><span className={styles.startBtnLabel}>Start</span></>}
        </button>

        <div className={styles.menuWrap}>
          <button
            className={styles.menuBtn}
            onClick={() => setMenuOpen(o => !o)}
            aria-label="More options"
          >
            <MoreHorizontal size={18} strokeWidth={2} />
          </button>
          {menuOpen && (
            <>
              <div
                className={styles.menuBackdrop}
                onClick={() => setMenuOpen(false)}
              />
              <div className={styles.menu}>
                <button
                  className={`${styles.menuItem} ${styles.menuItemLog}`}
                  onClick={() => { onLogAsDone(routine.id); setMenuOpen(false); }}
                  disabled={logAsDoneLoadingId === routine.id || routine.item_count === 0}
                >
                  {logAsDoneLoadingId === routine.id ? 'Loading…' : <><CheckCircle size={14} />Log as done</>}
                </button>
                <div className={styles.menuDivider} />
                <button
                  className={styles.menuItem}
                  onClick={() => { onDuplicate(routine.id); setMenuOpen(false); }}
                >
                  Duplicate
                </button>
                <button
                  className={`${styles.menuItem} ${styles.menuItemDanger}`}
                  onClick={() => { onDelete(routine.id); setMenuOpen(false); }}
                >
                  Delete
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// TemplateCard
// ─────────────────────────────────────────────────────────────

function TemplateCard({ template, onUse, loading }) {
  return (
    <div className={styles.templateCard}>
      <div>
        <h4 className={styles.templateName}>{template.name}</h4>
        <p className={styles.templateDesc}>{template.description}</p>
      </div>
      <button
        className={styles.templateBtn}
        onClick={() => onUse(template.id)}
        disabled={loading}
      >
        Use
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// CreateModal — simple name-only creation form
// ─────────────────────────────────────────────────────────────

function CreateModal({ onClose, onCreate }) {
  const [name, setName]     = useState('');
  const [busy, setBusy]     = useState(false);
  const [err, setErr]       = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) { setErr('Give your workout a name'); return; }
    setBusy(true);
    const { error } = await onCreate(name.trim());
    setBusy(false);
    if (error) { setErr(error); return; }
    onClose();
  }

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h2 className={styles.modalTitle}>New Workout</h2>
        <form onSubmit={handleSubmit}>
          <input
            className={`${styles.modalInput} ${err ? styles.modalInputErr : ''}`}
            type="text"
            placeholder="e.g. Push Day Heavy"
            value={name}
            onChange={e => { setName(e.target.value); setErr(''); }}
            autoFocus
            maxLength={150}
          />
          {err && <p className={styles.modalErr}>{err}</p>}
          <div className={styles.modalActions}>
            <button type="button" className={styles.modalCancel} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.modalCreate} disabled={busy}>
              {busy ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// DeleteConfirmSheet — bottom sheet replacing window.confirm
// ─────────────────────────────────────────────────────────────

function DeleteConfirmSheet({ name, onConfirm, onCancel }) {
  return (
    <>
      <div className={styles.confirmOverlay} onClick={onCancel} />
      <div className={styles.confirmSheet} role="dialog" aria-modal="true">
        <div className={styles.confirmHandle} />
        <h2 className={styles.confirmTitle}>{name}</h2>
        <p className={styles.confirmSub}>Delete this workout? This cannot be undone.</p>
        <div className={styles.confirmActions}>
          <button className={styles.confirmDeleteBtn} onClick={onConfirm}>
            Delete
          </button>
          <button className={styles.confirmCancelBtn} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// MyWorkoutsPage
// ─────────────────────────────────────────────────────────────

export default function MyWorkoutsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const weightUnit = user?.weight_unit ?? 'kg';
  const { routines, loading, error, create, remove, duplicate, fromTemplate } = useRoutines();

  const [showCreate,       setShowCreate]       = useState(false);
  const [showGenerate,     setShowGenerate]      = useState(false);
  const [showPaywall,      setShowPaywall]       = useState(false);
  const [paywallFeature,   setPaywallFeature]    = useState('Workout Generator');
  const [templates,        setTemplates]         = useState([]);
  const [tplLoading,       setTplLoading]        = useState(false);
  const [toast,            setToast]             = useState('');
  const [showBanner,       setShowBanner]        = useState(!!location.state?.newPlan);
  const [logAsDoneRoutine, setLogAsDoneRoutine]  = useState(null);
  const [logAsDoneLoadingId, setLogAsDoneLoadingId] = useState(null);
  const [completedSummary, setCompletedSummary]  = useState(null); // { sets, duration, routineName }
  const [deleteTarget,     setDeleteTarget]      = useState(null); // { id, name }

  // Load templates once
  useEffect(() => {
    fetchTemplates()
      .then(r => r.json())
      .then(json => { if (json.success) setTemplates(json.data); })
      .catch(() => {});
  }, []);

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  }

  async function handleCreate(name) {
    const { data, error } = await create(name);
    if (data) navigate(`/workouts/${data.id}`);
    return { error };
  }

  async function handleDuplicate(id) {
    const { data, error } = await duplicate(id);
    if (error) showToast('Could not duplicate');
    else showToast(`"${data.name}" created`);
  }

  function handleDelete(id) {
    const r = routines.find(r => r.id === id);
    setDeleteTarget({ id, name: r?.name ?? '' });
  }

  async function confirmDelete() {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    const { error } = await remove(target.id);
    if (error) showToast('Could not delete');
    else showToast(`"${target.name}" deleted`);
  }

  async function handleStart(id) {
    const r = await fetchRoutine(id);
    const j = await r.json();
    if (!j.success) { showToast('Could not start workout'); return; }
    navigate('/workout/active', { state: { routine: j.data } });
  }

  async function handleLogAsDone(id) {
    setLogAsDoneLoadingId(id);
    try {
      const r = await fetchRoutine(id);
      const j = await r.json();
      if (!j.success) { showToast('Could not load workout'); return; }
      setLogAsDoneRoutine(j.data);
    } finally {
      setLogAsDoneLoadingId(null);
    }
  }

  async function handleTemplate(tplId) {
    setTplLoading(true);
    const { data, error } = await fromTemplate(tplId);
    setTplLoading(false);
    if (error) { showToast('Could not create from template'); return; }
    navigate(`/workouts/${data.id}`);
  }

  // ── Render ───────────────────────────────────────────────

  return (
    <div className={styles.page}>

      {/* ── Header ──────────────────────────────────────────── */}
      <div className={styles.pageHeader}>
        <h1 className={styles.title}>My Workouts</h1>
        <p className={styles.subtitle}>Your saved routines</p>
        <div className={styles.headerBtns}>
          <button className={styles.headerNewBtn} onClick={() => setShowCreate(true)}>
            <Plus size={13} strokeWidth={2.5} />New
          </button>
          <button className={styles.headerAiBtn} onClick={() => setShowGenerate(true)}>
            <Zap size={13} strokeWidth={2.5} />
            AI Generate
          </button>
        </div>
      </div>

      {/* ── New plan banner ─────────────────────────────────── */}
      {showBanner && (
        <div className={styles.banner}>
          <div className={styles.bannerBody}>
            <span className={styles.bannerTitle}>Before your first workout</span>
            <p className={styles.bannerText}>
              Open each routine, tap any exercise, and set your starting weight, reps, and rest time.
              Getting these right from day one means every session tracks progress accurately.
            </p>
          </div>
          <button
            className={styles.bannerDismiss}
            onClick={() => setShowBanner(false)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {/* ── States ──────────────────────────────────────────── */}
      {loading && <Skeleton />}

      {error && !loading && (
        <p className={styles.errorMsg}>{error}</p>
      )}

      {/* ── Workout list ────────────────────────────────────── */}
      {!loading && !error && routines.length > 0 && (
        <div className={styles.routineList}>
          {routines.map(r => (
            <WorkoutCard
              key={r.id}
              routine={r}
              onOpen={id => navigate(`/workouts/${id}`)}
              onStart={handleStart}
              onLogAsDone={handleLogAsDone}
              logAsDoneLoadingId={logAsDoneLoadingId}
              onDuplicate={handleDuplicate}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* ── New workout button — below the list ─────────────── */}
      {!loading && !error && (
        <button className={styles.newBtn} onClick={() => setShowCreate(true)}>
          <Plus size={15} strokeWidth={2.5} />New Workout
        </button>
      )}

      {/* ── Empty state + templates ─────────────────────────── */}
      {!loading && !error && routines.length === 0 && (
        <div className={styles.emptyState}>
          <p className={styles.emptyTitle}>No workouts yet</p>
          <span className={styles.emptyHint}>
            Create your first routine or start with a template
          </span>
        </div>
      )}

      {/* ── Starter templates ───────────────────────────────── */}
      {!loading && templates.length > 0 && (
        <div className={styles.templatesSection}>
          <h2 className={styles.sectionTitle}>
            {routines.length === 0 ? 'Start with a template' : 'Templates'}
          </h2>
          <div className={styles.templateGrid}>
            {templates.map(t => (
              <TemplateCard
                key={t.id}
                template={t}
                onUse={handleTemplate}
                loading={tplLoading}
              />
            ))}
          </div>
        </div>
      )}

      {/* ── Generate Routine sheet ──────────────────────────── */}
      {showGenerate && (
        <GenerateRoutineSheet
          onClose={() => setShowGenerate(false)}
          onGenerated={id => { setShowGenerate(false); navigate(`/workouts/${id}`); }}
          onShowPaywall={feature => { setPaywallFeature(feature); setShowPaywall(true); }}
        />
      )}

      {/* ── Paywall sheet ───────────────────────────────────── */}
      {showPaywall && (
        <PaywallSheet
          onClose={() => setShowPaywall(false)}
          feature={paywallFeature}
        />
      )}

      {/* ── Create modal ────────────────────────────────────── */}
      {showCreate && (
        <CreateModal
          onClose={() => setShowCreate(false)}
          onCreate={handleCreate}
        />
      )}

      {/* ── Log As Done sheet ───────────────────────────────── */}
      {logAsDoneRoutine && (
        <LogAsDoneSheet
          routine={logAsDoneRoutine}
          weightUnit={weightUnit}
          onClose={() => setLogAsDoneRoutine(null)}
          onSuccess={({ sets }) => {
            setCompletedSummary({ sets, routineName: logAsDoneRoutine.name });
          }}
        />
      )}

      {/* ── Post-log summary overlay ─────────────────────────── */}
      {completedSummary && (
        <WorkoutSummaryOverlay
          sets={completedSummary.sets}
          routineName={completedSummary.routineName}
          onContinue={() => { setCompletedSummary(null); navigate('/history'); }}
        />
      )}

      {/* ── Delete confirmation sheet ───────────────────────── */}
      {deleteTarget && (
        <DeleteConfirmSheet
          name={deleteTarget.name}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {/* ── Toast ───────────────────────────────────────────── */}
      {toast && <div className={styles.toast}>{toast}</div>}

    </div>
  );
}
