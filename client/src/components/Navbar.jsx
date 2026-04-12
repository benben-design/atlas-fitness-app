// client/src/components/Navbar.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './Navbar.module.css';
import { useAuth } from '../hooks/useAuth.jsx';

export default function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={styles.navbar}>

      {/* Logo — clickable, navigates home */}
      <button className={styles.logo} onClick={() => { navigate('/'); closeMenu(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
        <span className={styles.logoMark}>FC</span>
        <span className={styles.logoText}>FitCore</span>
      </button>

      {/* ── Desktop nav ────────────────────────────────────── */}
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

      {/* ── Hamburger button (mobile only) ─────────────────── */}
      <button
        className={`${styles.hamburger} ${menuOpen ? styles.hamburgerOpen : ''}`}
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Toggle menu"
      >
        <span />
        <span />
        <span />
      </button>

      {/* ── Mobile drawer ──────────────────────────────────── */}
      {menuOpen && (
        <>
          <div className={styles.drawerBackdrop} onClick={closeMenu} aria-hidden="true" />
          <div className={styles.drawer}>
            <a href="#muscle-model" className={styles.drawerBtn} onClick={closeMenu}>Muscles</a>
            <a href="#about" className={styles.drawerBtn} onClick={closeMenu}>About</a>
            {user && (
              <>
                <button className={styles.drawerBtn} onClick={() => { navigate('/workouts'); closeMenu(); }}>
                  My Workouts
                </button>
                <button className={styles.drawerBtn} onClick={() => { navigate('/history'); closeMenu(); }}>
                  History
                </button>
                <button className={styles.drawerBtn} onClick={() => { signOut(); closeMenu(); }}>
                  Sign out
                </button>
                <span className={styles.drawerEmail}>{user.username ?? user.email}</span>
              </>
            )}
          </div>
        </>
      )}

    </header>
  );
}
