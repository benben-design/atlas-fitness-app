// client/src/App.jsx
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar             from './components/Navbar.jsx';
import HomePage           from './pages/HomePage.jsx';
import AuthPage           from './pages/AuthPage.jsx';
import WorkoutHistory     from './pages/WorkoutHistory.jsx';
import MyWorkoutsPage     from './pages/MyWorkoutsPage.jsx';
import WorkoutDetailPage  from './pages/WorkoutDetailPage.jsx';
import { useAuth }        from './hooks/useAuth.jsx';
import styles             from './App.module.css';

// ─────────────────────────────────────────────────────────────────────────────
// LoadingScreen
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
// Route guards
// ─────────────────────────────────────────────────────────────────────────────

// Redirects to /signin if not logged in
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/signin" replace />;
  return children;
}

// Redirects to / if already logged in
function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

// ─────────────────────────────────────────────────────────────────────────────
// App layout — Navbar + page content (for authenticated pages)
// ─────────────────────────────────────────────────────────────────────────────

function AppLayout({ children }) {
  return (
    <>
      <Navbar />
      <div className={styles.pageWrapper}>
        {children}
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// App
// ─────────────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <Routes>
      {/* Public routes — redirect to / if already signed in */}
      <Route path="/signin" element={<PublicRoute><AuthPage initialMode="signin" /></PublicRoute>} />
      <Route path="/signup" element={<PublicRoute><AuthPage initialMode="signup" /></PublicRoute>} />

      {/* Protected routes — redirect to /signin if not signed in */}
      <Route path="/" element={
        <ProtectedRoute>
          <AppLayout><HomePage /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/history" element={
        <ProtectedRoute>
          <AppLayout><WorkoutHistory /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/workouts" element={
        <ProtectedRoute>
          <AppLayout><MyWorkoutsPage /></AppLayout>
        </ProtectedRoute>
      } />
      <Route path="/workouts/:id" element={
        <ProtectedRoute>
          <AppLayout><WorkoutDetailPage /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
