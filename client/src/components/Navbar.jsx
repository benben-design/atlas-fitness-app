// client/src/components/Navbar.jsx
import { useNavigate, useLocation } from 'react-router-dom';
import styles from './Navbar.module.css';
import { useAuth } from '../hooks/useAuth.jsx';

// ── SVG icons for the bottom tab bar ────────────────────────
function IconHome({ active }) {
  const c = active ? 'var(--color-accent)' : 'var(--color-text-muted)';
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12L12 3l9 9" />
      <path d="M9 21V12h6v9" />
      <path d="M3 12v9h18V12" />
    </svg>
  );
}

function IconHistory({ active }) {
  const c = active ? 'var(--color-accent)' : 'var(--color-text-muted)';
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 15" />
    </svg>
  );
}

function IconWorkouts({ active }) {
  const c = active ? 'var(--color-accent)' : 'var(--color-text-muted)';
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <circle cx="3" cy="6" r="1.2" fill={c} stroke="none" />
      <circle cx="3" cy="12" r="1.2" fill={c} stroke="none" />
      <circle cx="3" cy="18" r="1.2" fill={c} stroke="none" />
    </svg>
  );
}

function IconProgress({ active }) {
  const c = active ? 'var(--color-accent)' : 'var(--color-text-muted)';
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function IconCoach({ active }) {
  const c = active ? 'var(--color-accent)' : 'var(--color-text-muted)';
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────
// Navbar
// ─────────────────────────────────────────────────────────────

// Must match TAB_ROUTES order in App.jsx
const TAB_PATHS = ['/workouts', '/', '/history', '/progress', '/coach'];

export default function Navbar() {
  const { user, signOut } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();

  const at = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const activeTabIndex = TAB_PATHS.findIndex(p =>
    p === '/' ? location.pathname === '/' : location.pathname.startsWith(p)
  );
  const indicatorIndex = activeTabIndex === -1 ? 0 : activeTabIndex;

  return (
    <>
      <header className={styles.navbar}>

        {/* Logo */}
        <button
          className={styles.logo}
          onClick={() => { navigate('/'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        >
          <span className={styles.logoMark}>FC</span>
          <span className={styles.logoText}>FitCore</span>
        </button>

        {/* ── Desktop nav ──────────────────────────────────── */}
        <nav className={styles.nav}>
          <a href="#muscle-model" className={styles.navLink}>Muscles</a>
        </nav>

        {user && (
          <div className={styles.userSlot}>
            <span className={styles.userEmail}>{user.username ?? user.email}</span>
            <button className={styles.historyBtn} onClick={() => navigate('/workouts')}>
              My Workouts
            </button>
            <button className={styles.historyBtn} onClick={() => navigate('/history')}>
              History
            </button>
            <button className={styles.historyBtn} onClick={() => navigate('/progress')}>
              Progress
            </button>
            <button className={styles.historyBtn} onClick={() => navigate('/coach')}>
              Coach
            </button>
            <button className={styles.signOutBtn} onClick={signOut}>Sign out</button>
          </div>
        )}

        {/* ── Mobile: compact sign-out ──────────────────────── */}
        {user && (
          <button className={styles.mobileSignOut} onClick={signOut}>
            Sign out
          </button>
        )}

      </header>

      {/* ── Bottom tab bar (mobile only) ─────────────────────── */}
      {user && (
        <nav className={styles.tabBar}>
          {/* Single indicator that slides between tabs */}
          <span
            className={styles.tabIndicator}
            style={{ left: `calc(${indicatorIndex} * 20% + 3.5%)` }}
          />

          <button
            className={`${styles.tabBtn} ${at('/workouts') ? styles.tabBtnActive : ''}`}
            onClick={() => navigate('/workouts')}
          >
            <IconWorkouts active={at('/workouts')} />
            <span className={styles.tabLabel}>Workouts</span>
          </button>

          <button
            className={`${styles.tabBtn} ${at('/') ? styles.tabBtnActive : ''}`}
            onClick={() => navigate('/')}
          >
            <IconHome active={at('/')} />
            <span className={styles.tabLabel}>Home</span>
          </button>

          <button
            className={`${styles.tabBtn} ${at('/history') ? styles.tabBtnActive : ''}`}
            onClick={() => navigate('/history')}
          >
            <IconHistory active={at('/history')} />
            <span className={styles.tabLabel}>History</span>
          </button>

          <button
            className={`${styles.tabBtn} ${at('/progress') ? styles.tabBtnActive : ''}`}
            onClick={() => navigate('/progress')}
          >
            <IconProgress active={at('/progress')} />
            <span className={styles.tabLabel}>Progress</span>
          </button>

          <button
            className={`${styles.tabBtn} ${at('/coach') ? styles.tabBtnActive : ''}`}
            onClick={() => navigate('/coach')}
          >
            <IconCoach active={at('/coach')} />
            <span className={styles.tabLabel}>Coach</span>
          </button>
        </nav>
      )}
    </>
  );
}
