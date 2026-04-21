// client/src/App.jsx
import { useRef }                    from 'react';
import { Routes, Route, Navigate,
         useNavigate, useLocation }  from 'react-router-dom';
import Navbar             from './components/Navbar.jsx';
import HomePage           from './pages/HomePage.jsx';
import AuthPage           from './pages/AuthPage.jsx';
import WorkoutHistory     from './pages/WorkoutHistory.jsx';
import MyWorkoutsPage     from './pages/MyWorkoutsPage.jsx';
import WorkoutDetailPage   from './pages/WorkoutDetailPage.jsx';
import ActiveWorkoutPage  from './pages/ActiveWorkoutPage.jsx';
import ProgressPage        from './pages/ProgressPage.jsx';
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

// Tab order matches the bottom bar: My Workouts | Home | History | Progress
const TAB_ROUTES = ['/workouts', '/', '/history', '/progress'];

function AppLayout({ children }) {
  const navigate    = useNavigate();
  const location    = useLocation();
  const touchStart  = useRef(null);

  const currentIndex = TAB_ROUTES.findIndex(r =>
    r === '/' ? location.pathname === '/' : location.pathname === r
  );
  const isTabPage = currentIndex !== -1;

  function handleTouchStart(e) {
    if (!isTabPage) return;
    // Don't intercept touches that start on the 3D canvas
    if (e.target.closest('canvas')) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }

  function handleTouchEnd(e) {
    if (!isTabPage || !touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;

    // Only fire if swipe is clearly horizontal (60px min, 1.5× more horizontal than vertical)
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

    if (dx < 0 && currentIndex < TAB_ROUTES.length - 1) {
      navigate(TAB_ROUTES[currentIndex + 1]); // swipe left → next page
    } else if (dx > 0 && currentIndex > 0) {
      navigate(TAB_ROUTES[currentIndex - 1]); // swipe right → prev page
    }
  }

  return (
    <>
      <Navbar />
      <div
        className={styles.pageWrapper}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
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

      <Route path="/progress" element={
        <ProtectedRoute>
          <AppLayout><ProgressPage /></AppLayout>
        </ProtectedRoute>
      } />

      {/* Active workout — full-screen, no Navbar */}
      <Route path="/workout/active" element={
        <ProtectedRoute><ActiveWorkoutPage /></ProtectedRoute>
      } />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
