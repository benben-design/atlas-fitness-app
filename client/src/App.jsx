// client/src/App.jsx
import { useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react';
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
import { Capacitor }     from '@capacitor/core';
import { useAuth }       from './hooks/useAuth.jsx';
import styles            from './App.module.css';

// Mark the root element before first render so CSS can target native-only rules
// without affecting the web app. Safe to call multiple times (idempotent).
if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add('is-native');
}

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
  const navigate     = useNavigate();
  const location     = useLocation();
  const containerRef = useRef(null);
  const panesRef     = useRef([]);   // DOM refs to each tab pane
  const activeAnims  = useRef([]);   // WAAPI Animation objects currently running
  const touchData    = useRef(null);
  const prevSafeRef  = useRef(null); // null = not yet initialised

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

  const safeIndex = Math.max(activeIndex, 0);

  // Refs so native event handlers never capture stale values
  const safeIndexRef = useRef(safeIndex);
  const navigateRef  = useRef(navigate);
  const isDetailRef  = useRef(isDetail);
  useEffect(() => { safeIndexRef.current = safeIndex; }, [safeIndex]);
  useEffect(() => { navigateRef.current  = navigate;  }, [navigate]);
  useEffect(() => { isDetailRef.current  = isDetail;  }, [isDetail]);

  // ── Animation helpers (stable — only use refs inside) ──────────

  // Cancel every owned WAAPI animation without resetting pane positions.
  const stopAnims = useCallback(() => {
    activeAnims.current.forEach(a => { try { a.cancel(); } catch (_) {} });
    activeAnims.current = [];
  }, []);

  // Current visual X of pane i — reads WAAPI fill via getComputedStyle.
  const getPaneX = useCallback((i) => {
    const pane = panesRef.current[i];
    if (!pane) return (i - safeIndexRef.current) * window.innerWidth;
    const tr = window.getComputedStyle(pane).translate;
    return (!tr || tr === 'none')
      ? (i - safeIndexRef.current) * window.innerWidth
      : parseFloat(tr);
  }, []);

  // Animate all panes to positions for newIdx using WAAPI.
  // velPxMs: release velocity (px/ms) — used to scale duration.
  const snapToIndex = useCallback((newIdx, velPxMs = 0) => {
    const W = window.innerWidth;
    stopAnims();

    const anims = [];
    panesRef.current.forEach((pane, i) => {
      if (!pane) return;
      const startX = getPaneX(i);
      const endX   = (i - newIdx) * W;
      if (Math.abs(startX - endX) < 0.5) {
        // Already there — pin with inline style in case fill was holding it
        pane.style.translate = `${endX}px 0`;
        return;
      }

      // Duration scales with remaining distance and release velocity so a
      // fast flick snaps instantly while a slow drag gets the full 320 ms.
      const dist    = Math.abs(endX - startX);
      const speed   = Math.max(Math.abs(velPxMs) * 1000, 400); // px/s, floor 400
      const timeSec = dist / speed;
      const dur     = Math.min(Math.max(timeSec * 1000, 120), 320);

      const anim = pane.animate(
        [{ translate: `${startX}px 0` }, { translate: `${endX}px 0` }],
        {
          duration: dur,
          easing:   'cubic-bezier(0.25, 0.46, 0.45, 0.94)', // ease-out: full speed from frame 1
          fill:     'forwards',
        }
      );
      anims.push({ anim, pane, endX });
    });

    activeAnims.current = anims.map(({ anim }) => anim);

    // On finish: commit final positions as inline styles and release WAAPI fill
    if (anims.length > 0) {
      anims[0].anim.addEventListener('finish', () => {
        anims.forEach(({ pane, endX }) => {
          pane.getAnimations().forEach(a => { try { a.cancel(); } catch (_) {} });
          pane.style.translate = `${endX}px 0`;
        });
        activeAnims.current = [];
      }, { once: true });
    }
  }, [stopAnims, getPaneX]);

  // ── Sync pane positions with router ───────────────────────────
  // useLayoutEffect: runs before paint, so initial positions are set before
  // the first frame. Tab-bar taps animate; swipe-triggered navigations skip
  // animation (prevSafeRef is pre-synced in onTouchEnd).
  useLayoutEffect(() => {
    const W = window.innerWidth;
    if (prevSafeRef.current === null) {
      // First mount: place panes instantly, no animation
      panesRef.current.forEach((pane, i) => {
        if (pane) pane.style.translate = `${(i - safeIndex) * W}px 0`;
      });
    } else if (prevSafeRef.current !== safeIndex) {
      // Tab-bar tap: animate to new position
      snapToIndex(safeIndex);
    }
    prevSafeRef.current = safeIndex;
  }, [safeIndex, snapToIndex]);

  // ── Touch gesture ─────────────────────────────────────────────

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function onTouchStart(e) {
      if (isDetailRef.current) return;
      if (e.target.closest('canvas')) return;
      if (e.target.closest('[data-no-swipe]')) return;

      // Freeze panes at their exact visual position (mid-animation interruption works too)
      panesRef.current.forEach((pane, i) => {
        if (!pane) return;
        const x = getPaneX(i); // reads WAAPI fill before cancelling
        pane.getAnimations().forEach(a => { try { a.cancel(); } catch (_) {} });
        pane.style.translate = `${x}px 0`; // pin at that position
      });
      activeAnims.current = [];

      touchData.current = {
        startX:    e.touches[0].clientX,
        startY:    e.touches[0].clientY,
        lastX:     e.touches[0].clientX,
        lastTime:  Date.now(),
        direction: null,
        velocity:  0,
      };
    }

    function onTouchMove(e) {
      if (!touchData.current) return;
      const x  = e.touches[0].clientX;
      const y  = e.touches[0].clientY;
      const dx = x - touchData.current.startX;
      const dy = y - touchData.current.startY;

      if (touchData.current.direction === null) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
        touchData.current.direction = Math.abs(dx) >= Math.abs(dy) ? 'h' : 'v';
      }
      if (touchData.current.direction !== 'h') return;

      e.preventDefault(); // block page scroll during horizontal swipe

      const now = Date.now();
      const dt  = now - touchData.current.lastTime;
      if (dt > 0) touchData.current.velocity = (x - touchData.current.lastX) / dt;
      touchData.current.lastX    = x;
      touchData.current.lastTime = now;

      const idx    = safeIndexRef.current;
      const maxIdx = TAB_ROUTES.length - 1;
      const W      = window.innerWidth;
      let   dragPx = dx;
      if ((idx === 0 && dx > 0) || (idx === maxIdx && dx < 0)) {
        dragPx = dx * 0.3; // rubber-band resistance at the edges
      }

      // Set each pane directly — zero CSS vars, zero React, zero re-renders
      panesRef.current.forEach((pane, i) => {
        if (pane) pane.style.translate = `${(i - idx) * W + dragPx}px 0`;
      });
    }

    function onTouchEnd(e) {
      if (!touchData.current) return;
      if (touchData.current.direction !== 'h') { touchData.current = null; return; }

      const { startX, velocity } = touchData.current;
      touchData.current = null;

      const x      = e.changedTouches[0].clientX;
      const dx     = x - startX;
      const W      = window.innerWidth;
      const idx    = safeIndexRef.current;
      const maxIdx = TAB_ROUTES.length - 1;

      const DIST_THRESH = W * 0.3;
      const VEL_THRESH  = 0.3; // px/ms

      const goNext = idx < maxIdx && (dx < -DIST_THRESH || (velocity < -VEL_THRESH && dx < -20));
      const goPrev = idx > 0      && (dx >  DIST_THRESH || (velocity >  VEL_THRESH && dx >  20));
      const newIdx = goNext ? idx + 1 : goPrev ? idx - 1 : idx;

      // Snap or spring-back via WAAPI — no CSS transition race conditions possible
      snapToIndex(newIdx, Math.abs(velocity));

      if (goNext || goPrev) {
        // Pre-sync prevSafeRef so useLayoutEffect skips re-animating on navigate re-render
        prevSafeRef.current = newIdx;
        navigateRef.current(TAB_ROUTES[newIdx]);
      }
    }

    function onTouchCancel() {
      if (!touchData.current) return;
      touchData.current = null;
      snapToIndex(safeIndexRef.current, 0);
    }

    el.addEventListener('touchstart',  onTouchStart,  { passive: true  });
    el.addEventListener('touchmove',   onTouchMove,   { passive: false }); // non-passive → can preventDefault
    el.addEventListener('touchend',    onTouchEnd,    { passive: true  });
    el.addEventListener('touchcancel', onTouchCancel, { passive: true  });
    return () => {
      el.removeEventListener('touchstart',  onTouchStart);
      el.removeEventListener('touchmove',   onTouchMove);
      el.removeEventListener('touchend',    onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
    };
  }, []); // empty deps — all mutable state accessed via refs

  return (
    <>
      <Navbar />
      <div ref={containerRef} className={styles.tabContainer}>
        {TAB_PAGES.map((Page, i) => (
          <div
            key={TAB_ROUTES[i]}
            className={styles.tabPane}
            ref={el => { panesRef.current[i] = el; }}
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
  const navigate  = useNavigate();
  const location  = useLocation();
  const navRef    = useRef(navigate);
  const pathRef   = useRef(location.pathname);
  useEffect(() => { navRef.current  = navigate;          }, [navigate]);
  useEffect(() => { pathRef.current = location.pathname; }, [location.pathname]);

  // ── Exit-confirmation dialog (Android back button on home) ────
  const [showExitDialog, setShowExitDialog] = useState(false);
  const showExitRef    = useRef(false);
  const capAppRef      = useRef(null);
  // Assigned on every render so the native handler always sees the latest
  const openDialogRef  = useRef(null);
  const closeDialogRef = useRef(null);
  openDialogRef.current  = () => { showExitRef.current = true;  setShowExitDialog(true);  };
  closeDialogRef.current = () => { showExitRef.current = false; setShowExitDialog(false); };

  // Native chrome setup (native only): match the status bar to the dark
  // theme, then hide the splash once the web app has painted. launchAutoHide
  // is false, so the splash bridges the native launch straight into the
  // painted app with no white flash.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    import('@capacitor/status-bar')
      .then(({ StatusBar, Style }) => {
        StatusBar.setStyle({ style: Style.Dark });               // light icons on dark
        StatusBar.setBackgroundColor({ color: '#0a0a0f' }).catch(() => {}); // Android only
      })
      .catch(() => {});

    import('@capacitor/splash-screen')
      .then(({ SplashScreen }) => SplashScreen.hide())
      .catch(() => {});
  }, []);

  // Android hardware back button — navigate within the app instead of exiting.
  // Uses refs so the listener closure never captures stale values.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let handle = null;
    import('@capacitor/app').then(({ App: CapApp }) => {
      capAppRef.current = CapApp;
      CapApp.addListener('backButton', () => {
        // Exit dialog open → dismiss it (back = stay)
        if (showExitRef.current) {
          closeDialogRef.current();
          return;
        }

        const path = pathRef.current;

        // Detail / standalone pages: go back to the previous screen
        if (path.startsWith('/workouts/') || path === '/profile') {
          navRef.current(-1);
          return;
        }

        // Non-home tab pages: go home
        if (['/workouts', '/history', '/progress', '/coach'].includes(path)) {
          navRef.current('/');
          return;
        }

        // Home page: ask before leaving
        if (path === '/') {
          openDialogRef.current();
          return;
        }

        // Active workout / auth / onboarding: minimize (session stays alive)
        CapApp.minimizeApp();
      }).then(h => { handle = h; });
    });

    return () => { handle?.remove(); };
  }, []);

  return (
    <>
      <Routes>
        <Route path="/signin"        element={<PublicRoute><AuthPage initialMode="signin" /></PublicRoute>} />
        <Route path="/signup"        element={<PublicRoute><AuthPage initialMode="signup" /></PublicRoute>} />
        <Route path="/onboarding"    element={<OnboardingRoute><OnboardingPage /></OnboardingRoute>} />
        <Route path="/workout/active" element={<ProtectedRoute><ActiveWorkoutPage /></ProtectedRoute>} />
        <Route path="/profile"        element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/*"              element={<ProtectedRoute><AppStart /></ProtectedRoute>} />
      </Routes>

      {/* ── Exit confirmation (Android back on home page) ────── */}
      {showExitDialog && (
        <div className={styles.exitOverlay} onClick={() => closeDialogRef.current()}>
          <div className={styles.exitCard} onClick={e => e.stopPropagation()}>
            <span className={styles.exitAccentBar} />
            <h2 className={styles.exitTitle}>LEAVING?</h2>
            <p className={styles.exitBody}>
              Close Atlas and return to your home screen?
            </p>
            <div className={styles.exitButtons}>
              <button
                className={styles.exitBtnStay}
                onClick={() => closeDialogRef.current()}
              >
                STAY
              </button>
              <button
                className={styles.exitBtnLeave}
                onClick={() => capAppRef.current?.exitApp()}
              >
                LEAVE
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
