// client/src/components/Navbar.jsx
import styles from './Navbar.module.css';

export default function Navbar() {
  return (
    <header className={styles.navbar}>
      <div className={styles.logo}>
        <span className={styles.logoMark}>FC</span>
        <span className={styles.logoText}>FitCore</span>
      </div>
      <nav className={styles.nav}>
        <a href="#model" className={styles.navLink}>Muscles</a>
        <a href="#about"  className={styles.navLink}>About</a>
      </nav>
    </header>
  );
}
