// client/src/pages/ProfilePage.jsx
import { useState, useEffect }      from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import styles                       from './ProfilePage.module.css';
import { useAuth }                  from '../hooks/useAuth.jsx';
import { authFetch }                from '../lib/api.js';
import { cmToFtIn, ftInToCm, toKg, displayWeight } from '../lib/units.js';
import AvatarCharacter              from '../components/AvatarCharacter.jsx';

const AVATAR_COLORS = [
  '#e8ff47', '#00e5ff', '#ff4d94', '#b14dff',
  '#ff7a00', '#00e676', '#ff3d3d', '#4d94ff',
];

export default function ProfilePage() {
  const { user, patchUser, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Captured on first render — the ?upgraded=true param is stripped in an
  // effect below, so we snapshot it now. When true, the user arrived here via
  // an external Stripe redirect and has no valid history entry to go back to,
  // so every exit path must route into the app instead of navigate(-1).
  const [arrivedFromUpgrade] = useState(() => searchParams.get('upgraded') === 'true');

  // Single exit point: avoids navigate(-1) dead-ends after the Stripe redirect.
  function exitProfile() {
    if (arrivedFromUpgrade) navigate('/workouts', { replace: true });
    else                    navigate(-1);
  }

  const [loading,       setLoading]       = useState(true);
  const [saving,        setSaving]        = useState(false);
  const [error,         setError]         = useState(null);
  const [showUpgradeBanner, setShowUpgradeBanner] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError,   setPortalError]   = useState(null);

  const [avatarColor, setAvatarColor] = useState(user?.avatar_color ?? '#e8ff47');
  const [gender,      setGender]      = useState(null);
  const [dob,         setDob]         = useState('');
  const [weightVal,   setWeightVal]   = useState('');
  const [weightUnit,  setWeightUnit]  = useState(user?.weight_unit ?? 'kg');
  const [heightVal,   setHeightVal]   = useState('');
  const [heightFt,    setHeightFt]    = useState('');
  const [heightIn,    setHeightIn]    = useState('');
  const [heightUnit,  setHeightUnit]  = useState('cm');

  // ── Load ─────────────────────────────────────────────────────
  useEffect(() => {
    authFetch('/api/profile')
      .then(r => r.json())
      .then(data => {
        if (!data.success) return;
        const p = data.data;
        if (p.avatar_color)        setAvatarColor(p.avatar_color);
        if (p.gender)              setGender(p.gender);
        if (p.date_of_birth)       setDob(p.date_of_birth.slice(0, 10));
        if (p.weight_unit)         setWeightUnit(p.weight_unit);
        if (p.body_weight_kg != null)
          setWeightVal(String(displayWeight(p.body_weight_kg, p.weight_unit ?? 'kg')));
        if (p.height_cm != null) {
          setHeightVal(String(Math.round(p.height_cm)));
          const ftIn = cmToFtIn(p.height_cm);
          setHeightFt(String(ftIn.ft));
          setHeightIn(String(ftIn.in));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // ── Stripe upgrade confirmation ───────────────────────────────
  // If Stripe redirected back with ?upgraded=true, fetch fresh user state
  // from the server to confirm PRO status — never trust the URL param itself.
  useEffect(() => {
    if (searchParams.get('upgraded') !== 'true') return;

    // Remove the param immediately so a refresh doesn't re-trigger this
    setSearchParams({}, { replace: true });

    authFetch('/api/auth/me')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.user?.is_pro) {
          patchUser({ is_pro: true });
          setShowUpgradeBanner(true);
        }
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // If Stripe's billing portal redirected back with ?from=portal, the user may
  // have changed their subscription (e.g. cancelled), so re-sync user state from
  // the server. Then replace the URL to strip the param AND drop the portal's
  // history entry — fixes the stale PRO badge and the broken back button.
  useEffect(() => {
    if (searchParams.get('from') !== 'portal') return;

    authFetch('/api/auth/me')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.user) patchUser(data.user);
      })
      .catch(() => {})
      .finally(() => navigate('/profile', { replace: true }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep PRO status fresh without a page redirect. The Stripe billing portal now
  // opens in a new tab, so when the user closes it and switches back to the app
  // the tab becomes visible again — that's our cue to re-sync user data so a
  // cancellation (or any subscription change) is reflected immediately.
  useEffect(() => {
    function syncUser() {
      authFetch('/api/auth/me')
        .then(r => r.ok ? r.json() : null)
        .then(data => { if (data?.user) patchUser(data.user); })
        .catch(() => {});
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') syncUser();
    }

    syncUser(); // also sync once on mount
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Unit switches ─────────────────────────────────────────────
  function switchWeightUnit(newUnit) {
    if (newUnit === weightUnit) return;
    const n = parseFloat(weightVal);
    if (!isNaN(n)) {
      setWeightVal(
        newUnit === 'lbs'
          ? String(Math.round(n * 2.20462 * 10) / 10)
          : String(Math.round(n / 2.20462 * 10) / 10),
      );
    }
    setWeightUnit(newUnit);
  }

  function switchHeightUnit(newUnit) {
    if (newUnit === heightUnit) return;
    if (newUnit === 'ft') {
      const cm = parseFloat(heightVal);
      if (!isNaN(cm)) {
        const ftIn = cmToFtIn(cm);
        setHeightFt(String(ftIn.ft));
        setHeightIn(String(ftIn.in));
      }
    } else {
      const cm = ftInToCm(heightFt, heightIn);
      if (cm) setHeightVal(String(Math.round(cm)));
    }
    setHeightUnit(newUnit);
  }

  // ── Save ──────────────────────────────────────────────────────
  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const body = { avatar_color: avatarColor, weight_unit: weightUnit };
      if (gender) body.gender        = gender;
      if (dob)    body.date_of_birth = dob;

      const heightCm = heightUnit === 'ft'
        ? ftInToCm(heightFt, heightIn)
        : parseFloat(heightVal) || null;
      if (heightCm && heightCm >= 50 && heightCm <= 300) body.height_cm = heightCm;

      const weightKg = weightVal ? toKg(weightVal, weightUnit) : null;
      if (weightKg != null && weightKg >= 0 && weightKg <= 600) body.body_weight_kg = weightKg;

      const res  = await authFetch('/api/profile', {
        method:  'PUT',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        patchUser({ avatar_color: avatarColor, weight_unit: weightUnit, gender: gender ?? user?.gender });
        exitProfile();
      } else {
        setError(data.error ?? 'Failed to save');
      }
    } catch {
      setError('Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    navigate('/signin', { replace: true });
  }

  async function handleManageSubscription() {
    setPortalLoading(true);
    setPortalError(null);
    // Open the tab synchronously, BEFORE the await — browsers only allow
    // window.open inside the user-gesture context. After the async fetch
    // resolves we point this already-open tab at the Stripe portal URL.
    // The app stays mounted, so back-navigation never breaks; on return the
    // visibilitychange effect above re-syncs PRO status.
    const portalWindow = window.open('', '_blank');
    try {
      const res  = await authFetch('/api/payments/portal', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) { portalWindow.close(); throw new Error(data.error || 'Something went wrong'); }
      portalWindow.location.href = data.url;
    } catch (err) {
      setPortalError(err.message || 'Could not open billing portal. Please try again.');
    } finally {
      setPortalLoading(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className={styles.page}>

      {/* ── PRO upgrade success banner ────────────────────────── */}
      {showUpgradeBanner && (
        <div className={styles.upgradeBanner}>
          <span>✦ Welcome to Atlas PRO! Your account has been upgraded.</span>
          <button
            className={styles.upgradeBannerClose}
            onClick={() => { setShowUpgradeBanner(false); exitProfile(); }}
            aria-label="Dismiss"
          >✕</button>
        </div>
      )}

      {/* ── Top bar ──────────────────────────────────────────── */}
      <div className={styles.topBar}>
        <button className={styles.backBtn} onClick={exitProfile} aria-label="Go back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <h1 className={styles.pageTitle}>My Profile</h1>
        <button
          className={styles.saveBtn}
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? <span className={styles.spinner} /> : 'Save'}
        </button>
      </div>

      {/* ── Scrollable body ──────────────────────────────────── */}
      <div className={styles.body}>
        {loading ? (
          <div className={styles.loadingRow}><span className={styles.spinner} /></div>
        ) : (
          <>
            {/* Avatar preview */}
            <div className={styles.avatarPreviewRow}>
              <AvatarCharacter gender={gender} color={avatarColor} size={72} username={user?.username ?? ''} />
              <div className={styles.avatarInfo}>
                <div className={styles.avatarNameRow}>
                  <span className={styles.avatarUsername}>{user?.username ?? user?.email}</span>
                  {user?.is_pro && <span className={styles.proBadge}>PRO</span>}
                </div>
                <span className={styles.avatarSub}>
                  {gender ? gender.charAt(0).toUpperCase() + gender.slice(1) : 'No gender set'}
                </span>
              </div>
            </div>

            {/* Avatar colour */}
            <div className={styles.section}>
              <p className={styles.sectionLabel}>Avatar Colour</p>
              <div className={styles.colorGrid}>
                {AVATAR_COLORS.map(c => (
                  <button
                    key={c}
                    type="button"
                    className={`${styles.colorCircle} ${avatarColor === c ? styles.colorCircleActive : ''}`}
                    style={{ background: c }}
                    onClick={() => setAvatarColor(c)}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
            </div>

            {/* Gender */}
            <div className={styles.section}>
              <p className={styles.sectionLabel}>Gender</p>
              <div className={styles.pillRow}>
                {['male', 'female', 'other'].map(g => (
                  <button
                    key={g}
                    type="button"
                    className={`${styles.pill} ${gender === g ? styles.pillActive : ''}`}
                    onClick={() => setGender(prev => prev === g ? null : g)}
                  >
                    {g.charAt(0).toUpperCase() + g.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Date of birth */}
            <div className={styles.section}>
              <p className={styles.sectionLabel}>Date of Birth</p>
              <input
                type="date"
                className={styles.dateInput}
                value={dob}
                onChange={e => setDob(e.target.value)}
                max={new Date().toISOString().slice(0, 10)}
              />
            </div>

            {/* Body weight */}
            <div className={styles.section}>
              <p className={styles.sectionLabel}>Body Weight</p>
              <div className={styles.inputRow}>
                <input
                  type="number" className={styles.numberInput}
                  min="0" max="999" step="0.5" placeholder="—"
                  value={weightVal} onChange={e => setWeightVal(e.target.value)}
                />
                <div className={styles.unitToggle}>
                  <button type="button"
                    className={`${styles.unitBtn} ${weightUnit === 'kg'  ? styles.unitBtnActive : ''}`}
                    onClick={() => switchWeightUnit('kg')}>kg</button>
                  <button type="button"
                    className={`${styles.unitBtn} ${weightUnit === 'lbs' ? styles.unitBtnActive : ''}`}
                    onClick={() => switchWeightUnit('lbs')}>lbs</button>
                </div>
              </div>
            </div>

            {/* Height */}
            <div className={styles.section}>
              <p className={styles.sectionLabel}>Height</p>
              <div className={styles.inputRow}>
                {heightUnit === 'cm' ? (
                  <input
                    type="number" className={styles.numberInput}
                    min="50" max="300" step="1" placeholder="—"
                    value={heightVal} onChange={e => setHeightVal(e.target.value)}
                  />
                ) : (
                  <div className={styles.ftInRow}>
                    <input type="number" className={styles.numberInputSm}
                      min="3" max="8" step="1" placeholder="ft"
                      value={heightFt} onChange={e => setHeightFt(e.target.value)} />
                    <span className={styles.ftInSep}>′</span>
                    <input type="number" className={styles.numberInputSm}
                      min="0" max="11" step="1" placeholder="in"
                      value={heightIn} onChange={e => setHeightIn(e.target.value)} />
                    <span className={styles.ftInSep}>″</span>
                  </div>
                )}
                <div className={styles.unitToggle}>
                  <button type="button"
                    className={`${styles.unitBtn} ${heightUnit === 'cm' ? styles.unitBtnActive : ''}`}
                    onClick={() => switchHeightUnit('cm')}>cm</button>
                  <button type="button"
                    className={`${styles.unitBtn} ${heightUnit === 'ft' ? styles.unitBtnActive : ''}`}
                    onClick={() => switchHeightUnit('ft')}>ft</button>
                </div>
              </div>
            </div>

            {error && <p className={styles.errorMsg}>{error}</p>}

            {/* Manage Subscription — PRO users only */}
            {user?.is_pro && (
              <div className={styles.section}>
                <p className={styles.sectionLabel}>Subscription</p>
                <button
                  className={styles.manageSubBtn}
                  onClick={handleManageSubscription}
                  disabled={portalLoading}
                >
                  {portalLoading
                    ? <span className={styles.portalSpinner} aria-hidden="true" />
                    : 'Manage Subscription'}
                </button>
                {portalError && <p className={styles.portalError}>{portalError}</p>}
              </div>
            )}

            {/* Sign out */}
            <button className={styles.signOutBtn} onClick={handleSignOut}>
              Sign Out
            </button>
          </>
        )}
      </div>
    </div>
  );
}
