// client/src/components/Navbar.jsx
import styles from './Navbar.module.css';
import { useAuth } from '../hooks/useAuth.jsx';

export default function Navbar({ setCurrentPage }) {
  const { user, signOut } = useAuth();

  return (
    <header className={styles.navbar}>

      {/* Logo — clickable, navigates home */}
      <button className={styles.logo} onClick={() => setCurrentPage('home')}>
        <span className={styles.logoMark}>FC</span>
        <span className={styles.logoText}>FitCore</span>
      </button>

      <nav className={styles.nav}>
        <a href="#model" className={styles.navLink}>Muscles</a>
        <a href="#about"  className={styles.navLink}>About</a>
      </nav>

      {user && (
        <div className={styles.userSlot}>
          <span className={styles.userEmail}>{user.email}</span>
          <button className={styles.historyBtn} onClick={() => setCurrentPage('history')}>
            History
          </button>
          <button className={styles.signOutBtn} onClick={signOut}>Sign out</button>
        </div>
      )}

    </header>
  );
}
