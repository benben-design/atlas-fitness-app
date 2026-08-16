// client/src/pages/CoachPage.jsx
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import { Zap, Brain, Clock } from 'lucide-react';
import { authFetch } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { isPurchasesSupported, fetchProOffer } from '../lib/revenuecat.js';
import GenerateRoutineSheet from '../components/GenerateRoutineSheet.jsx';
import PaywallSheet         from '../components/PaywallSheet.jsx';
import styles from './CoachPage.module.css';

// ─────────────────────────────────────────────────────────────

function relativeTime(iso) {
  const diff  = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 1)  return 'just now';
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days  < 7)  return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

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


export default function CoachPage({ isTabActive = false }) {
  const { user } = useAuth();
  const [messages, setMessages]         = useState([]);
  const [input, setInput]               = useState('');
  const [streaming, setStreaming]       = useState(false);
  const [showGenerate, setShowGenerate] = useState(false);
  const [showPaywall, setShowPaywall]   = useState(false);
  const [paywallFeature, setPaywallFeature] = useState('AI Coach');
  const [historyLoaded, setHistoryLoaded]   = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [conversations, setConversations]   = useState([]);
  const [showHistory, setShowHistory]       = useState(false);
  const [monthlyCount, setMonthlyCount]     = useState(null);
  // Localized store price for the PRO badge. Stays null on web / before the
  // offering loads, in which case the badge falls back to a bare "PRO".
  const [proPrice, setProPrice]             = useState(null);

  function openPaywall(feature) {
    setPaywallFeature(feature);
    setShowPaywall(true);
  }
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  function loadConversations() {
    return authFetch('/api/coach/conversations')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const list = data?.conversations ?? [];
        setConversations(list);
        return list;
      })
      .catch(() => []);
  }

  // Populate the history panel on mount — always start with a fresh chat
  useEffect(() => {
    loadConversations().finally(() => setHistoryLoaded(true));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-scroll to bottom whenever messages update
  useEffect(() => {
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Resolve the real store price for the PRO badge rather than hardcoding it —
  // the store owns the price, and it varies by currency and region. Native +
  // configured only; anywhere else proPrice stays null and the badge shows
  // "PRO" with no price, which is never wrong.
  useEffect(() => {
    if (!user?.is_pro || !isPurchasesSupported()) return;
    let alive = true;
    fetchProOffer()
      .then(({ priceString }) => { if (alive && priceString) setProPrice(priceString); })
      .catch(() => { /* leave the price off rather than show a stale one */ });
    return () => { alive = false; };
  }, [user?.is_pro]);

  // ── Send ────────────────────────────────────────────────────
  async function handleSend() {
    const content = input.trim();
    if (!content || streaming) return;

    if (!user?.is_pro) {
      openPaywall('AI Coach');
      return;
    }

    const userMsg = { role: 'user', content };
    const history = [...messages, userMsg];
    setMessages([...history, { role: 'assistant', content: '' }]);
    setInput('');
    setStreaming(true);

    try {
      const res = await authFetch('/api/coach/chat', {
        method: 'POST',
        body: JSON.stringify({ messages: history, conversation_id: conversationId }),
      });

      if (!res.ok) {
        let body = {};
        try { body = await res.json(); } catch {}
        if (res.status === 403 && body.error === 'PRO_REQUIRED') {
          setMessages(prev => prev.slice(0, -1));
          openPaywall('AI Coach');
          return;
        }
        if (res.status === 429) {
          const msg = body.error === 'MONTHLY_LIMIT_REACHED'
            ? `That's your 350 messages for this month — great work putting in the reps! 💪 Your coach will be ready for you again on ${body.reset_date ?? 'the 1st'}. See you then.`
            : 'Something went wrong. Please try again.';
          setMessages(prev => {
            const updated = [...prev];
            updated[updated.length - 1] = { ...updated[updated.length - 1], content: msg };
            return updated;
          });
          return;
        }
        throw new Error('Request failed');
      }

      const returnedId    = res.headers.get('X-Conversation-Id');
      if (returnedId) setConversationId(returnedId);
      const rawCount = res.headers.get('X-Monthly-Message-Count');
      if (rawCount) setMonthlyCount(parseInt(rawCount, 10));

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
      loadConversations();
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

  function handleNewChat() {
    setConversationId(null);
    setMessages([]);
    setShowHistory(false);
    setMonthlyCount(null);
  }

  async function handleSelectConversation(conv) {
    setShowHistory(false);
    setConversationId(conv.id);
    setMessages([]);
    setHistoryLoaded(false);
    const r    = await authFetch(`/api/coach/messages?conversation_id=${conv.id}`).catch(() => null);
    const data = r?.ok ? await r.json() : null;
    if (data?.messages?.length) setMessages(data.messages);
    setHistoryLoaded(true);
  }

  async function handleDeleteConversation(id, e) {
    e.stopPropagation();
    await authFetch(`/api/coach/conversations/${id}`, { method: 'DELETE' }).catch(() => {});
    setConversations(prev => prev.filter(c => c.id !== id));
    if (id === conversationId) {
      setConversationId(null);
      setMessages([]);
    }
  }

  async function handleClearHistory() {
    if (streaming) return;
    if (conversationId) {
      await authFetch(`/api/coach/conversations/${conversationId}`, { method: 'DELETE' }).catch(() => {});
      setConversations(prev => prev.filter(c => c.id !== conversationId));
    }
    setConversationId(null);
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
              onClick={() => user?.is_pro ? setShowGenerate(true) : openPaywall('AI Workout Generator')}
            >
              <Zap size={13} strokeWidth={2.5} />
              Generate Routine
            </button>
            <button
              className={`${styles.historyBtn} ${showHistory ? styles.historyBtnActive : ''}`}
              onClick={() => setShowHistory(v => !v)}
            >
              <Clock size={13} strokeWidth={2} />
              History
            </button>
            {messages.length > 0 && !streaming && (
              <>
                <button className={styles.newChatBtn} onClick={handleNewChat}>
                  + New chat
                </button>
                <button className={styles.clearBtn} onClick={handleClearHistory}>
                  Clear chat
                </button>
              </>
            )}
            {user?.is_pro && (
              <button className={styles.proBadge}>
                {proPrice ? `PRO — ${proPrice}` : 'PRO'}
              </button>
            )}
          </div>
        </div>

        {/* ── History panel ──────────────────────────────────── */}
        {showHistory && (
          <div className={styles.historyPanel}>
            {conversations.length === 0 ? (
              <p className={styles.historyEmpty}>No previous conversations</p>
            ) : (
              conversations.map(conv => (
                <button
                  key={conv.id}
                  className={`${styles.historyRow} ${conv.id === conversationId ? styles.historyRowActive : ''}`}
                  onClick={() => handleSelectConversation(conv)}
                >
                  <div className={styles.historyRowInner}>
                    <span className={styles.historyTitle}>{conv.title}</span>
                    <span className={styles.historyTime}>{relativeTime(conv.last_message_at)}</span>
                  </div>
                  <span
                    className={styles.historyDeleteBtn}
                    role="button"
                    onClick={e => handleDeleteConversation(conv.id, e)}
                    aria-label="Delete conversation"
                  >✕</span>
                </button>
              ))
            )}
          </div>
        )}

        {/* ── Monthly usage warning ──────────────────────────── */}
        {monthlyCount !== null && monthlyCount >= 315 && monthlyCount < 350 && (
          <div className={styles.monthlyWarning}>
            You've used {monthlyCount} of your 350 monthly messages.
          </div>
        )}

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
        {showGenerate && (
          <GenerateRoutineSheet
            onClose={() => setShowGenerate(false)}
            onGenerated={handleRoutineGenerated}
            onShowPaywall={openPaywall}
          />
        )}

        {/* ── Paywall sheet ──────────────────────────────────── */}
        {showPaywall && (
          <PaywallSheet
            onClose={() => setShowPaywall(false)}
            feature={paywallFeature}
          />
        )}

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
