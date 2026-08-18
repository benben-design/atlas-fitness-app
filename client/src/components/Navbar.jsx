// client/src/components/Navbar.jsx
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Clock, Dumbbell, BarChart2, MessageSquare } from 'lucide-react';
import styles          from './Navbar.module.css';
import { useAuth }     from '../hooks/useAuth.jsx';
import AvatarCharacter from './AvatarCharacter.jsx';

// ── Avatar button (navigates to /profile) ────────────────────

function AvatarBtn({ user, mobile = false }) {
  const navigate      = useNavigate();
  const color         = user?.avatar_color ?? '#e8ff47';
  const gender        = user?.gender ?? null;
  const size          = mobile ? 38 : 42;
  const profileNeeded = !user?.gender;

  return (
    <div className={`${styles.avatarWrap} ${mobile ? styles.avatarWrapMobile : ''}`}>
      <button
        className={styles.avatarBtn}
        onClick={() => navigate('/profile')}
        aria-label="Edit profile"
      >
        <span className={styles.navUsername}>
          {user?.username ?? user?.email?.split('@')[0] ?? ''}
        </span>
        <span className={styles.avatarRelative}>
          <AvatarCharacter gender={gender} color={color} size={size} username={user?.username ?? ''} className={styles.avatar} />
          {profileNeeded && <span className={styles.profileBadge} title="Complete your profile" />}
        </span>
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Navbar
// ─────────────────────────────────────────────────────────────

const TAB_PATHS = ['/workouts', '/', '/history', '/progress', '/coach'];

export default function Navbar() {
  const { user }  = useAuth();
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
      <header id="main-navbar" className={styles.navbar}>

        {/* Logo + PRO lockup */}
        <div className={styles.logoLockup}>
          <button
            className={styles.logo}
            onClick={() => { navigate('/'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          >
            <img src="/assets/circle-logo.png" alt="Atlas" className={styles.logoImg} />
          </button>
          {/* Capability badge — true for complimentary grants too */}
          {user?.is_pro_effective && <span className={styles.proBadge}>PRO</span>}
        </div>

        {/* ── Desktop nav — centered primary navigation ────── */}
        {user && (
          <nav className={styles.nav}>
            <button className={`${styles.navLink} ${at('/workouts') ? styles.navLinkActive : ''}`} onClick={() => navigate('/workouts')}>My Workouts</button>
            <button className={`${styles.navLink} ${at('/') ? styles.navLinkActive : ''}`} onClick={() => { navigate('/'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Home</button>
            <button className={`${styles.navLink} ${at('/history') ? styles.navLinkActive : ''}`} onClick={() => navigate('/history')}>History</button>
            <button className={`${styles.navLink} ${at('/progress') ? styles.navLinkActive : ''}`} onClick={() => navigate('/progress')}>Progress</button>
            <button className={`${styles.navLink} ${at('/coach') ? styles.navLinkActive : ''}`} onClick={() => navigate('/coach')}>Coach</button>
          </nav>
        )}

        {/* ── Desktop: avatar (right) ──────────────────────── */}
        {user && (
          <div className={styles.userSlot}>
            <AvatarBtn user={user} />
          </div>
        )}

        {/* ── Mobile: avatar only (top-right) ──────────────── */}
        {user && <AvatarBtn user={user} mobile />}

      </header>

      {/* ── Bottom tab bar (mobile only) ─────────────────────── */}
      {user && (
        <nav id="bottom-tabbar" className={styles.tabBar}>
          <span
            className={styles.tabIndicator}
            style={{ left: `calc(${indicatorIndex} * 20% + 3.5%)` }}
          />

          <button className={`${styles.tabBtn} ${at('/workouts') ? styles.tabBtnActive : ''}`} onClick={() => navigate('/workouts')}>
            <Dumbbell size={22} strokeWidth={1.8} color={at('/workouts') ? 'var(--color-accent)' : 'var(--color-text-muted)'} />
            <span className={styles.tabLabel}>Workouts</span>
          </button>
          <button className={`${styles.tabBtn} ${at('/') ? styles.tabBtnActive : ''}`} onClick={() => navigate('/')}>
            <Home size={22} strokeWidth={1.8} color={at('/') ? 'var(--color-accent)' : 'var(--color-text-muted)'} />
            <span className={styles.tabLabel}>Home</span>
          </button>
          <button className={`${styles.tabBtn} ${at('/history') ? styles.tabBtnActive : ''}`} onClick={() => navigate('/history')}>
            <Clock size={22} strokeWidth={1.8} color={at('/history') ? 'var(--color-accent)' : 'var(--color-text-muted)'} />
            <span className={styles.tabLabel}>History</span>
          </button>
          <button className={`${styles.tabBtn} ${at('/progress') ? styles.tabBtnActive : ''}`} onClick={() => navigate('/progress')}>
            <BarChart2 size={22} strokeWidth={1.8} color={at('/progress') ? 'var(--color-accent)' : 'var(--color-text-muted)'} />
            <span className={styles.tabLabel}>Progress</span>
          </button>
          <button className={`${styles.tabBtn} ${at('/coach') ? styles.tabBtnActive : ''}`} onClick={() => navigate('/coach')}>
            <MessageSquare size={22} strokeWidth={1.8} color={at('/coach') ? 'var(--color-accent)' : 'var(--color-text-muted)'} />
            <span className={styles.tabLabel}>Coach</span>
          </button>
        </nav>
      )}
    </>
  );
}
