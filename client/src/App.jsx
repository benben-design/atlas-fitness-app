// client/src/App.jsx
import { useState } from 'react';
import Navbar          from './components/Navbar.jsx';
import HomePage        from './pages/HomePage.jsx';
import AuthPage        from './pages/AuthPage.jsx';
import WorkoutHistory  from './pages/WorkoutHistory.jsx';
import { useAuth }     from './hooks/useAuth.jsx';
import styles          from './App.module.css';

// ─────────────────────────────────────────────────────────────────────────────
// LoadingScreen — shown while the session check is in progress on first load
// ─────────────────────────────────────────────────────────────────────────────

const loadingStyles = {
  wrapper: {
    minHeight: '100vh',
    background: 'var(--color-bg)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '20px',
  },
  logo: {
    fontFamily: 'var(--font-display)',
    fontSize: '42px',
    color: 'var(--color-accent)',
    letterSpacing: '0.06em',
    lineHeight: 1,
  },
  bar: {
    width: '48px',
    height: '2px',
    background: 'var(--color-accent)',
    animation: 'fitcore-shimmer 1.2s ease-in-out infinite',
  },
};

function LoadingScreen() {
  return (
    <div style={loadingStyles.wrapper}>
      <style>{`
        @keyframes fitcore-shimmer {
          0%, 100% { opacity: 0.3; }
          50%       { opacity: 1; }
        }
      `}</style>
      <div style={loadingStyles.logo}>FITCORE</div>
      <div style={loadingStyles.bar} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// App — three-state render: loading → auth → app
// ─────────────────────────────────────────────────────────────────────────────

export default function App() {
  const { user, loading } = useAuth();
  const [currentPage, setCurrentPage] = useState('home');

  if (loading) return <LoadingScreen />;

  return (
    <div key={user ? 'app' : 'auth'} style={{ opacity: 1, transition: 'opacity 200ms ease' }}>
      {user ? (
        <>
          <Navbar setCurrentPage={setCurrentPage} />
          <div key={currentPage} className={styles.pageWrapper}>
            {currentPage === 'home'    && <HomePage />}
            {currentPage === 'history' && <WorkoutHistory />}
          </div>
        </>
      ) : (
        <AuthPage />
      )}
    </div>
  );
}
