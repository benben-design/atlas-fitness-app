// client/src/App.jsx
import { useRef, useState, useEffect } from 'react';
import { Routes, Route, Navigate,
         useNavigate, useLocation }    from 'react-router-dom';
import Navbar            from './components/Navbar.jsx';
import HomePage          from './pages/HomePage.jsx';
import AuthPage          from './pages/AuthPage.jsx';
import WorkoutHistory    from './pages/WorkoutHistory.jsx';
import MyWorkoutsPage    from './pages/MyWorkoutsPage.jsx';
import WorkoutDetailPage from './pages/WorkoutDetailPage.jsx';
import ActiveWorkoutPage from './pages/ActiveWorkoutPage.jsx';
import ProfilePage       from './pages/ProfilePage.jsx';
import ProgressPage      from './pages/ProgressPage.jsx';
import CoachPage         from './pages/CoachPage.jsx';
import OnboardingPage    from './pages/OnboardingPage.jsx';
import { useAuth }       from './hooks/useAuth.jsx';
import styles            from './App.module.css';

// ─────────────────────────────────────────────────────────────
// LoadingScreen
// ─────────────────────────────────────────────────────────────

const loadingStyles = {
  wrapper: {
    minHeight: '100vh', background: 'var(--color-bg)',
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center', gap: '16px',
  },
  img: {
    width: '88px', height: '88px', borderRadius: '50%', objectFit: 'contain',
    filter: 'drop-shadow(0 0 18px rgba(232,255,71,0.35))',
    animation: 'atlas-pulse 2.4s ease-in-out infinite',
  },
  logo: {
    fontFamily: "'Barlow Condensed', 'Bebas Neue', sans-serif",
    fontWeight: 900, fontSize: '52px',
    color: 'var(--color-accent)', letterSpacing: '0.18em', lineHeight: 1,
    textShadow: '0 0 40px rgba(232,255,71,0.45), 0 0 80px rgba(232,255,71,0.18)',
  },
  bar: {
    width: '48px', height: '2px', background: 'var(--color-accent)',
    animation: 'atlas-shimmer 1.2s ease-in-out infinite',
    marginTop: '4px',
  },
};

function LoadingScreen() {
  return (
    <div style={loadingStyles.wrapper}>
      <style>{`
        @keyframes atlas-shimmer{0%,100%{opacity:.3}50%{opacity:1}}
        @keyframes atlas-pulse{0%,100%{filter:drop-shadow(0 0 14px rgba(232,255,71,0.3))}50%{filter:drop-shadow(0 0 28px rgba(232,255,71,0.6))}}
      `}</style>
      <img src="/assets/circle-logo.png" alt="Atlas" style={loadingStyles.img} />
      <div style={loadingStyles.logo}>ATLAS</div>
      <div style={loadingStyles.bar} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Route guards
// ─────────────────────────────────────────────────────────────

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user)   return <Navigate to="/signin" replace />;
  if (!user.onboarding_completed) return <Navigate to="/onboarding" replace />;
  return children;
}

function OnboardingRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user)   return <Navigate to="/signin" replace />;
  if (user.onboarding_completed) return <Navigate to="/workouts" replace />;
  return children;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user)    return <Navigate to="/" replace />;
  return children;
}

// ─────────────────────────────────────────────────────────────
// Tab configuration — order matches bottom bar
// ─────────────────────────────────────────────────────────────

const TAB_ROUTES = ['/workouts', '/', '/history', '/progress', '/coach'];
const TAB_PAGES  = [MyWorkoutsPage, HomePage, WorkoutHistory, ProgressPage, CoachPage];

// ─────────────────────────────────────────────────────────────
// AppStart — redirects to /workouts on every fresh page load.
//
// Module-level flag: resets on every page refresh (JS module is
// re-evaluated), but stays true during in-session navigations so
// the tab bar can freely navigate to /coach, /progress, etc.
// ─────────────────────────────────────────────────────────────

let appSessionStarted = false;

function AppStart() {
  const location = useLocation();
  const isDetail = /^\/workouts\/.+/.test(location.pathname);

  if (!appSessionStarted) {
    if (!isDetail && location.pathname !== '/') {
      // Don't set the flag yet — let the Navigate commit first.
      // Setting it here would cause React 18 concurrent renders to skip the redirect.
      return <Navigate to="/" replace />;
    }
    appSessionStarted = true;
  }

  return <AppLayout />;
}

// ─────────────────────────────────────────────────────────────
// AppLayout — single persistent instance
//
// All four tab pages are always mounted. CSS transforms slide
// them off/on screen so state (including the WebGL context) is
// never destroyed when switching tabs.
// ─────────────────────────────────────────────────────────────

function AppLayout() {
  const navigate   = useNavigate();
  const location   = useLocation();
  const touchStart = useRef(null);

  const isDetail = /^\/workouts\/.+/.test(location.pathname);

  const [detailMounted, setDetailMounted] = useState(isDetail);
  useEffect(() => {
    if (isDetail) {
      setDetailMounted(true);
    } else {
      const t = setTimeout(() => setDetailMounted(false), 320);
      return () => clearTimeout(t);
    }
  }, [isDetail]);

  const activeIndex = isDetail
    ? 0
    : TAB_ROUTES.findIndex(r =>
        r === '/' ? location.pathname === '/' : location.pathname === r
      );

  useEffect(() => {
    if (!isDetail && activeIndex === -1) navigate('/', { replace: true });
  }, [activeIndex, isDetail, navigate]);

  function handleTouchStart(e) {
    if (e.target.closest('canvas')) return;
    if (e.target.closest('[data-no-swipe]')) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }

  function handleTouchMove(e) {
    if (!touchStart.current) return;
    const dx = Math.abs(e.touches[0].clientX - touchStart.current.x);
    const dy = Math.abs(e.touches[0].clientY - touchStart.current.y);
    if (dy > dx + 10) touchStart.current = null;
  }

  function handleTouchEnd(e) {
    if (!touchStart.current || activeIndex < 0) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0 && activeIndex < TAB_ROUTES.length - 1) navigate(TAB_ROUTES[activeIndex + 1]);
    else if (dx > 0 && activeIndex > 0)                navigate(TAB_ROUTES[activeIndex - 1]);
  }

  const safeIndex = Math.max(activeIndex, 0);

  return (
    <>
      <Navbar />
      <div
        className={styles.tabContainer}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {TAB_PAGES.map((Page, i) => (
          <div
            key={TAB_ROUTES[i]}
            className={styles.tabPane}
            style={{ '--tab-offset': i - safeIndex }}
            aria-hidden={i !== activeIndex || isDetail}
          >
            <Page isTabActive={i === activeIndex && !isDetail} />
          </div>
        ))}

        <div id="detail-pane" className={`${styles.detailPane} ${isDetail ? styles.detailPaneOpen : ''}`}>
          {detailMounted && (
            <Routes>
              <Route path="/workouts/:id" element={<WorkoutDetailPage />} />
            </Routes>
          )}
        </div>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// App
// ─────────────────────────────────────────────────────────────

export default function App() {
  return (
    <Routes>
      <Route path="/signin" element={<PublicRoute><AuthPage initialMode="signin" /></PublicRoute>} />
      <Route path="/signup" element={<PublicRoute><AuthPage initialMode="signup" /></PublicRoute>} />
      <Route path="/onboarding" element={<OnboardingRoute><OnboardingPage /></OnboardingRoute>} />
      <Route path="/workout/active" element={<ProtectedRoute><ActiveWorkoutPage /></ProtectedRoute>} />
      <Route path="/profile"        element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route path="/*" element={<ProtectedRoute><AppStart /></ProtectedRoute>} />
    </Routes>
  );
}
