// client/src/pages/CoachPage.jsx
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import { Zap, Brain } from 'lucide-react';
import { authFetch } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import GenerateRoutineSheet from '../components/GenerateRoutineSheet.jsx';
import PaywallSheet         from '../components/PaywallSheet.jsx';
import styles from './CoachPage.module.css';

// ─────────────────────────────────────────────────────────────

const SUGGESTIONS = [
  'What should I train today?',
  'Am I overtraining?',
  'Suggest a weight for bench press',
  "How's my progress this month?",
];

// ─────────────────────────────────────────────────────────────
// CoachPage
// ─────────────────────────────────────────────────────────────

const PRO_EMAIL = import.meta.env.VITE_PRO_EMAIL;

export default function CoachPage({ isTabActive = false }) {
  const { user } = useAuth();
  const [messages, setMessages]         = useState([]);
  const [input, setInput]               = useState('');
  const [streaming, setStreaming]       = useState(false);
  const [showGenerate, setShowGenerate] = useState(false);
  const [showPaywall, setShowPaywall]   = useState(false);
  const [paywallFeature, setPaywallFeature] = useState('AI Coach');
  const [historyLoaded, setHistoryLoaded]   = useState(false);

  function openPaywall(feature) {
    setPaywallFeature(feature);
    setShowPaywall(true);
  }
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  // Load persisted conversation history on mount
  useEffect(() => {
    authFetch('/api/coach/messages')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.messages?.length) setMessages(data.messages);
      })
      .catch(() => {})
      .finally(() => setHistoryLoaded(true));
  }, []);

  // Auto-scroll to bottom whenever messages update
  useEffect(() => {
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // ── Send ────────────────────────────────────────────────────
  async function handleSend() {
    const content = input.trim();
    if (!content || streaming) return;

    const userMsg = { role: 'user', content };
    const history = [...messages, userMsg];
    setMessages([...history, { role: 'assistant', content: '' }]);
    setInput('');
    setStreaming(true);

    try {
      const res = await authFetch('/api/coach/chat', {
        method: 'POST',
        body: JSON.stringify({ messages: history }),
      });

      if (!res.ok) {
        if (res.status === 403) {
          let body = {};
          try { body = await res.json(); } catch {}
          if (body.error === 'PRO_REQUIRED') {
            setMessages(prev => prev.slice(0, -1));
            openPaywall('AI Coach');
            return;
          }
        }
        throw new Error('Request failed');
      }

      const reader  = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer    = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (raw === '[DONE]') continue;
          try {
            const { text } = JSON.parse(raw);
            if (text) {
              setMessages(prev => {
                const updated = [...prev];
                const last    = { ...updated[updated.length - 1] };
                last.content += text;
                updated[updated.length - 1] = last;
                return updated;
              });
            }
          } catch {}
        }
      }
    } catch {
      setMessages(prev => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...updated[updated.length - 1],
          content: 'Sorry, something went wrong. Please try again.',
        };
        return updated;
      });
    } finally {
      setStreaming(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function fillInput(text) {
    setInput(text);
    inputRef.current?.focus();
  }

  async function handleClearHistory() {
    if (streaming) return;
    await authFetch('/api/coach/messages', { method: 'DELETE' }).catch(() => {});
    setMessages([]);
  }

  function handleRoutineGenerated() {
    setMessages(prev => [...prev, {
      role: 'assistant',
      content: 'Your personalised routine has been saved to My Workouts! Head to the Workouts tab to check it out and start training.',
    }]);
  }

  const isTyping =
    streaming &&
    messages.length > 0 &&
    messages[messages.length - 1].role === 'assistant' &&
    messages[messages.length - 1].content === '';

  // ── Render ──────────────────────────────────────────────────
  return (
    <>
      <div className={styles.page}>

        {/* ── Header ─────────────────────────────────────────── */}
        <div className={styles.header}>
          <h1 className={styles.title}>COACH</h1>
          <p className={styles.subtitle}>Your AI training partner</p>
          <div className={styles.headerActions}>
            <button
              className={styles.actionBtn}
              onClick={() => setShowGenerate(true)}
            >
              <Zap size={13} strokeWidth={2.5} />
              Generate Routine
            </button>
            {messages.length > 0 && !streaming && (
              <button className={styles.clearBtn} onClick={handleClearHistory}>
                Clear chat
              </button>
            )}
            {user?.email === PRO_EMAIL && (
              <button className={styles.proBadge}>
                PRO — $12/mo
              </button>
            )}
          </div>
        </div>

        {/* ── Message list ───────────────────────────────────── */}
        <div className={styles.messages}>
          {!historyLoaded ? (
            <div className={styles.empty}>
              <div className={styles.loadingDots}>
                <span /><span /><span />
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className={styles.empty}>
              <div className={styles.emptyIcon}><Brain size={48} strokeWidth={1.5} /></div>
              <h2 className={styles.emptyHeading}>Ask your coach anything</h2>
              <div className={styles.chips}>
                {SUGGESTIONS.map(s => (
                  <button key={s} className={styles.chip} onClick={() => fillInput(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <div
                key={i}
                className={`${styles.bubble} ${
                  msg.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant
                }`}
              >
                {msg.role === 'assistant' && i === messages.length - 1 && isTyping ? (
                  <div className={styles.typingDots}>
                    <span /><span /><span />
                  </div>
                ) : msg.role === 'assistant' ? (
                  <div className={styles.bubbleText}>
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className={styles.bubbleText}>{msg.content}</p>
                )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* ── Generate Routine sheet ─────────────────────────── */}
        <GenerateRoutineSheet
          isOpen={showGenerate}
          onClose={() => setShowGenerate(false)}
          onGenerated={handleRoutineGenerated}
          onShowPaywall={openPaywall}
        />

        {/* ── Paywall sheet ──────────────────────────────────── */}
        <PaywallSheet
          isOpen={showPaywall}
          onClose={() => setShowPaywall(false)}
          feature={paywallFeature}
        />

      </div>

      {/* ── Input bar — portalled to body ──────────────────────── */}
      {isTabActive && createPortal(
        <div className={styles.inputBar}>
          <div className={styles.inputBarInner}>
            <input
              ref={inputRef}
              className={styles.input}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask your coach…"
              disabled={streaming}
              autoComplete="off"
            />
            <button
              className={styles.sendBtn}
              onClick={handleSend}
              disabled={!input.trim() || streaming}
              aria-label="Send message"
            >
              <svg
                width="18" height="18" viewBox="0 0 24 24"
                fill="none" stroke="currentColor"
                strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              >
                <line x1="12" y1="19" x2="12" y2="5" />
                <polyline points="5 12 12 5 19 12" />
              </svg>
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
