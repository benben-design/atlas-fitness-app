// client/src/pages/AuthPage.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import styles from './AuthPage.module.css';

// ─────────────────────────────────────────────────────────────────────────────
// AuthPage
// ─────────────────────────────────────────────────────────────────────────────

export default function AuthPage({ initialMode = 'signin' }) {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState(initialMode);

  // Sync mode when navigating between /signin and /signup
  useEffect(() => {
    setMode(initialMode);
    setUsername('');
    setEmail('');
    setPassword('');
    setConfirm('');
    setErrors({});
  }, [initialMode]);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const isSignUp = mode === 'signup';

  // ─────────────────────────────────────────────────────────────────────────
  // Mode toggle — clears all fields and errors
  // ─────────────────────────────────────────────────────────────────────────

  function handleToggle() {
    navigate(isSignUp ? '/signin' : '/signup');
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Client-side validation
  // ─────────────────────────────────────────────────────────────────────────

  function validate() {
    const next = {};

    if (isSignUp && (!username || username.trim().length < 2)) {
      next.username = 'Username must be at least 2 characters.';
    }

    if (!email || !email.includes('@')) {
      next.email = 'Enter a valid email address.';
    }

    if (!password || password.length < 6) {
      next.password = 'Password must be at least 6 characters.';
    }

    if (isSignUp && confirm !== password) {
      next.confirm = 'Passwords do not match.';
    }

    return next;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Submit
  // ─────────────────────────────────────────────────────────────────────────

  async function handleSubmit(e) {
    e.preventDefault();

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    const { error } = isSignUp
      ? await signUp(email, password, username)
      : await signIn(email, password);

    setLoading(false);

    if (error) {
      setErrors({ server: error.message });
    }
    // On success — App.jsx handles redirect via onAuthStateChange
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className={styles.page}>
      <div className={styles.card}>

        {/* Logo */}
        <div className={styles.logoWrap}>
          <img src="/assets/circle-logo.png" alt="Atlas" className={styles.logoImg} />
          <div className={styles.logoName}>ATLAS</div>
        </div>
        <div className={styles.tagline}>Train smarter. See the difference.</div>

        {/* Form */}
        <form className={styles.form} onSubmit={handleSubmit} noValidate>

          {/* Username — sign up only */}
          <div className={`${styles.confirmWrap} ${isSignUp ? styles.confirmWrapVisible : ''}`}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="auth-username">Username</label>
              <input
                id="auth-username"
                className={`${styles.input} ${errors.username ? styles.inputError : ''}`}
                type="text"
                placeholder="How should we call you?"
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoComplete="username"
                tabIndex={isSignUp ? 0 : -1}
              />
              {errors.username && <span className={styles.errorMsg}>{errors.username}</span>}
            </div>
          </div>

          {/* Email */}
          <div className={styles.field}>
            <label className={styles.label} htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
            />
            {errors.email && <span className={styles.errorMsg}>{errors.email}</span>}
          </div>

          {/* Password */}
          <div className={styles.field}>
            <label className={styles.label} htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              className={`${styles.input} ${errors.password ? styles.inputError : ''}`}
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
            />
            {errors.password && <span className={styles.errorMsg}>{errors.password}</span>}
          </div>

          {/* Confirm Password — slides in/out */}
          <div className={`${styles.confirmWrap} ${isSignUp ? styles.confirmWrapVisible : ''}`}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="auth-confirm">Confirm Password</label>
              <input
                id="auth-confirm"
                className={`${styles.input} ${errors.confirm ? styles.inputError : ''}`}
                type="password"
                placeholder="Repeat your password"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                autoComplete="new-password"
                tabIndex={isSignUp ? 0 : -1}
              />
              {errors.confirm && <span className={styles.errorMsg}>{errors.confirm}</span>}
            </div>
          </div>

          {/* Server-level error */}
          {errors.server && <span className={styles.errorMsg}>{errors.server}</span>}

          {/* Submit */}
          <button
            type="submit"
            className={styles.button}
            disabled={loading}
          >
            {loading ? 'Please wait…' : isSignUp ? 'Sign Up' : 'Sign In'}
          </button>

        </form>

        {/* Toggle */}
        <div className={styles.toggle}>
          {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
          <button className={styles.toggleLink} onClick={handleToggle} type="button">
            {isSignUp ? 'Sign in' : 'Sign up'}
          </button>
        </div>

        {/* TODO: forgot password flow */}

      </div>
    </div>
  );
}
