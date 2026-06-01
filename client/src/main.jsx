// client/src/main.jsx
// client/src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './hooks/useAuth.jsx';
import './styles/global.css';

// ─────────────────────────────────────────────────────────────
// ErrorBoundary — catches render errors and shows a fallback screen
// ─────────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Uncaught render error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '20px',
          padding: '24px',
          background: '#0a0a0f',
          textAlign: 'center',
        }}
      >
        <img
          src="/assets/circle-logo.png"
          alt="Atlas"
          width={72}
          height={72}
          style={{ display: 'block' }}
        />
        <h1
          style={{
            color: '#e8ff47',
            fontSize: '22px',
            fontWeight: 600,
            margin: 0,
          }}
        >
          Something went wrong
        </h1>
        <button
          onClick={() => window.location.reload()}
          style={{
            marginTop: '8px',
            padding: '12px 28px',
            background: '#e8ff47',
            color: '#0a0a0f',
            border: 'none',
            borderRadius: '12px',
            fontSize: '15px',
            fontWeight: 700,
            letterSpacing: '0.04em',
            cursor: 'pointer',
          }}
        >
          Reload App
        </button>
      </div>
    );
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
