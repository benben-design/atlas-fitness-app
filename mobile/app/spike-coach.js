// mobile/app/spike-coach.js
// ─────────────────────────────────────────────────────────────
// Phase 1 spike (throwaway): stream the AI coach reply with expo/fetch, the way CoachPage does
// on the web, and measure when each chunk and token arrives.
//   ?encoding=identity  sends Accept-Encoding: identity (the server then skips compression)
//   ?encoding=default   lets expo/fetch send its own "zstd, br, gzip"
//   ?run=<anything>     starts a run on open; a new value starts a new run (deep links)
// Signs in to the LOCAL server with the dev test user from mobile/.env.local (token mode) and
// sends the request through apiFetch (Bearer), exactly as the app will. The real coach screen
// is built in Phase 3.
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { API_URL } from '../src/lib/config';
import { apiFetch } from '../src/lib/apiClient';
import { signIn } from '../src/api/auth';

const EMAIL    = process.env.EXPO_PUBLIC_DEV_TEST_EMAIL;
const PASSWORD = process.env.EXPO_PUBLIC_DEV_TEST_PASSWORD;

const QUESTION = 'In three short sentences: how many rest days per week do you recommend for me?';

// config.js already refuses the production API in development builds.
const CONFIG_ERROR =
  !API_URL ? 'EXPO_PUBLIC_API_URL is not set (mobile/.env.local)'
  : !EMAIL || !PASSWORD ? 'Dev test user is not set (mobile/.env.local)'
  : null;

const log = (...args) => console.log('[spike-coach]', ...args);
const ms  = t => `${Math.round(t)} ms`;

export default function SpikeCoach() {
  const { encoding = 'identity', run } = useLocalSearchParams();
  const [status, setStatus]   = useState(CONFIG_ERROR ?? 'Ready');
  const [reply, setReply]     = useState('');
  const [metrics, setMetrics] = useState([]);
  const running = useRef(false);

  const start = useCallback(async (mode) => {
    if (CONFIG_ERROR || running.current) return;
    running.current = true;
    setReply('');
    setMetrics([]);

    try {
      // ── Sign in (token mode) ───────────────────────────────────
      setStatus('Signing in...');
      const { user, error } = await signIn(EMAIL, PASSWORD);
      log(`sign-in ${error ? `failed: ${error.message}` : `ok, is_pro_effective=${user.is_pro_effective}`}`);
      if (error) throw new Error(`sign-in: ${error.message}`);

      // ── Coach request, same body and parsing as CoachPage ──────
      setStatus(`Asking the coach (encoding: ${mode})...`);
      const headers = mode === 'identity' ? { 'Accept-Encoding': 'identity' } : {};

      const t0  = performance.now();
      const res = await apiFetch('/api/coach/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({ messages: [{ role: 'user', content: QUESTION }], conversation_id: null }),
      });
      const tHeaders = performance.now() - t0;

      if (!res.ok) {
        let body = {};
        try { body = await res.json(); } catch {}
        log(`chat ${res.status} body=${JSON.stringify(body)} headers at ${ms(tHeaders)}`);
        setStatus(`HTTP ${res.status}: ${body.error ?? 'request failed'}`);
        setMetrics([['HTTP status', String(res.status)], ['Error', String(body.error)], ['Headers at', ms(tHeaders)]]);
        return;
      }

      const conversationId = res.headers.get('X-Conversation-Id');
      const monthlyCount   = res.headers.get('X-Monthly-Message-Count');
      log(`chat ${res.status} headers at ${ms(tHeaders)} conversation=${conversationId ? 'present' : 'MISSING'} monthly=${monthlyCount}`);

      const reader  = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer    = '';
      let text      = '';
      let done      = false;
      const chunkTimes = [];
      const tokenTimes = [];

      while (true) {
        const { done: finished, value } = await reader.read();
        if (finished) break;
        const t = performance.now() - t0;
        chunkTimes.push(t);

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (raw === '[DONE]') { done = true; continue; }
          try {
            const { text: token } = JSON.parse(raw);
            if (token) {
              tokenTimes.push(t);
              text += token;
              setReply(text);
            }
          } catch {}
        }
      }

      const tEnd = performance.now() - t0;
      const gaps = chunkTimes.slice(1).map((t, i) => t - chunkTimes[i]);
      const rows = [
        ['Encoding', mode],
        ['Headers at', ms(tHeaders)],
        ['Chunks', String(chunkTimes.length)],
        ['First chunk', chunkTimes.length ? ms(chunkTimes[0]) : '-'],
        ['Tokens', String(tokenTimes.length)],
        ['First token', tokenTimes.length ? ms(tokenTimes[0]) : '-'],
        ['Last token', tokenTimes.length ? ms(tokenTimes.at(-1)) : '-'],
        ['Max gap', gaps.length ? ms(Math.max(...gaps)) : '-'],
        ['[DONE]', done ? 'yes' : 'NO'],
        ['Conversation id', conversationId ? 'yes' : 'MISSING'],
        ['Monthly count', String(monthlyCount)],
        ['Total', ms(tEnd)],
      ];
      setMetrics(rows);
      setStatus(chunkTimes.length > 1 ? 'Streamed' : 'Arrived in one piece');
      log(rows.map(([k, v]) => `${k}=${v}`).join(' | '));
      log(`chunk times: ${chunkTimes.slice(0, 15).map(t => Math.round(t)).join(', ')}${chunkTimes.length > 15 ? ', ...' : ''}`);
      log(`reply ${text.length} chars`);
    } catch (err) {
      log('error:', String(err?.message ?? err));
      setStatus(`Error: ${String(err?.message ?? err)}`);
    } finally {
      running.current = false;
    }
  }, []);

  // Deep links with ?run=<value> start a run, so a test needs no taps on the phone.
  useEffect(() => {
    if (run) start(encoding === 'default' ? 'default' : 'identity');
  }, [run, encoding, start]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>COACH STREAM SPIKE</Text>
      <Text style={styles.subtitle}>{API_URL ?? 'no API URL'}</Text>
      <Text style={styles.status}>{status}</Text>

      <View style={styles.buttons}>
        <Pressable style={styles.button} onPress={() => start('identity')}>
          <Text style={styles.buttonText}>Run - identity</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={() => start('default')}>
          <Text style={styles.buttonText}>Run - default</Text>
        </Pressable>
      </View>

      {metrics.length > 0 && (
        <View style={styles.metrics}>
          {metrics.map(([k, v]) => (
            <View key={k} style={styles.row}>
              <Text style={styles.key}>{k}</Text>
              <Text style={styles.value}>{v}</Text>
            </View>
          ))}
        </View>
      )}

      {reply.length > 0 && <Text style={styles.reply}>{reply}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen:     { flex: 1, backgroundColor: '#0a0a0f' },
  content:    { padding: 24, paddingTop: 64, gap: 12 },
  title:      { color: '#e8ff47', fontSize: 24, fontWeight: '700', letterSpacing: 3 },
  subtitle:   { color: '#8888aa', fontSize: 12 },
  status:     { color: '#f0f0f5', fontSize: 16, fontWeight: '600' },
  buttons:    { flexDirection: 'row', gap: 12 },
  button:     { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#1c1c28', alignItems: 'center' },
  buttonText: { color: '#f0f0f5', fontSize: 14 },
  metrics:    { borderRadius: 12, backgroundColor: '#12121a', padding: 12, gap: 6 },
  row:        { flexDirection: 'row', justifyContent: 'space-between' },
  key:        { color: '#8888aa', fontSize: 13 },
  value:      { color: '#f0f0f5', fontSize: 13, fontWeight: '600' },
  reply:      { color: '#f0f0f5', fontSize: 15, lineHeight: 22, backgroundColor: '#1c1c28', borderRadius: 12, padding: 14 },
});
