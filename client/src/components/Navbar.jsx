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

// ─────────────────────────────────────────────────────────────
// Navbar
// ─────────────────────────────────────────────────────────────

export default function Navbar() {
  const { user, signOut } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();

  const at = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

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
          <a href="#about" className={styles.navLink}>About</a>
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
          <button
            className={`${styles.tabBtn} ${at('/workouts') ? styles.tabBtnActive : ''}`}
            onClick={() => navigate('/workouts')}
          >
            <IconWorkouts active={at('/workouts')} />
            <span className={styles.tabLabel}>My Workouts</span>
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
        </nav>
      )}
    </>
  );
}
