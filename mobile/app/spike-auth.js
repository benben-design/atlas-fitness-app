// mobile/app/spike-auth.js
// ─────────────────────────────────────────────────────────────
// Phase 1 spike (throwaway screen, real modules): token auth against the LOCAL server, with
// the tokens in secure storage. Exercises src/api/auth.js and src/lib/apiClient.js.
//   ?action=status | login | me | restore | invalidate | burst | logout
//   ?run=<anything>  starts the action on open; a new value starts a new run (deep links)
// Never shows or logs token values: only whether they exist and when the access token expires.
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { API_URL } from '../src/lib/config';
import { apiFetch, onSessionExpired } from '../src/lib/apiClient';
import { getAccessToken, hasStoredSession, loadTokens, saveTokens } from '../src/lib/tokens';
import { restoreSession, signIn, signOut } from '../src/api/auth';

const EMAIL    = process.env.EXPO_PUBLIC_DEV_TEST_EMAIL;
const PASSWORD = process.env.EXPO_PUBLIC_DEV_TEST_PASSWORD;

const ACTIONS = ['status', 'login', 'me', 'restore', 'invalidate', 'burst', 'logout'];

const log = (...args) => console.log('[spike-auth]', ...args);

// Reads the expiry from the JWT payload (not secret); the token itself is never shown.
function accessExpiry(token) {
  if (!token) return 'none';
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')));
    const minutes = Math.round((exp * 1000 - Date.now()) / 60000);
    return minutes > 0 ? `expires in ${minutes} min` : `expired ${-minutes} min ago`;
  } catch {
    return 'not a JWT';
  }
}

async function describeTokens() {
  await loadTokens();
  return `refresh token stored: ${(await hasStoredSession()) ? 'yes' : 'no'} | access token: ${accessExpiry(getAccessToken())}`;
}

export default function SpikeAuth() {
  const { action, run } = useLocalSearchParams();
  const [lines, setLines] = useState([]);
  const expiredEvents = useRef(0);
  const running = useRef(false);

  const out = useCallback((line) => {
    log(line);
    setLines(prev => [...prev, line]);
  }, []);

  useEffect(() => onSessionExpired(() => {
    expiredEvents.current += 1;
    out(`session-expired event (${expiredEvents.current})`);
  }), [out]);

  const start = useCallback(async (name) => {
    if (running.current) return;
    running.current = true;
    out(`--- ${name} ---`);

    try {
      if (name === 'status') {
        out(await describeTokens());
      }

      if (name === 'login') {
        const { user, error } = await signIn(EMAIL, PASSWORD);
        out(error ? `sign-in failed: ${error.message}` : `signed in as ${user.username}, is_pro_effective=${user.is_pro_effective}`);
        out(await describeTokens());
      }

      if (name === 'me') {
        await loadTokens();
        const before = getAccessToken();
        out(`before: ${accessExpiry(before)}`);
        const res  = await apiFetch('/api/auth/me');
        const body = await res.json().catch(() => ({}));
        out(`GET /me -> ${res.status} ${body.user ? `user ${body.user.username}` : body.error ?? ''}`);
        out(`access token refreshed: ${getAccessToken() !== before ? 'yes' : 'no'} | now: ${accessExpiry(getAccessToken())}`);
      }

      if (name === 'restore') {
        const user = await restoreSession();
        out(`restoreSession -> ${user ? `user ${user.username}` : 'null (signed out)'}`);
      }

      if (name === 'invalidate') {
        await saveTokens({ access_token: 'invalid.access.token' });
        out(`stored access token replaced with an invalid one | ${await describeTokens()}`);
      }

      if (name === 'burst') {
        await saveTokens({ access_token: 'invalid.access.token' });
        out('three concurrent GET /me with an invalid access token (expect one refresh in the log)');
        const results = await Promise.all([1, 2, 3].map(() => apiFetch('/api/auth/me')));
        out(`statuses: ${results.map(r => r.status).join(', ')}`);
        out(await describeTokens());
      }

      if (name === 'logout') {
        await signOut();
        out(`signed out | ${await describeTokens()}`);
        const res = await apiFetch('/api/auth/me');
        out(`GET /me after sign-out -> ${res.status} (session-expired events so far: ${expiredEvents.current})`);
      }
    } catch (err) {
      out(`error: ${String(err?.message ?? err)}`);
    } finally {
      running.current = false;
    }
  }, [out]);

  // Deep links with ?run=<value> start the action, so a test needs no taps on the phone.
  useEffect(() => {
    if (run && ACTIONS.includes(action)) start(action);
  }, [run, action, start]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>AUTH SPIKE</Text>
      <Text style={styles.subtitle}>{API_URL || 'no API URL'}</Text>

      <View style={styles.buttons}>
        {ACTIONS.map(name => (
          <Pressable key={name} style={styles.button} onPress={() => start(name)}>
            <Text style={styles.buttonText}>{name}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.log}>
        {lines.map((line, i) => <Text key={i} style={styles.line}>{line}</Text>)}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen:     { flex: 1, backgroundColor: '#0a0a0f' },
  content:    { padding: 24, paddingTop: 64, gap: 12 },
  title:      { color: '#e8ff47', fontSize: 24, fontWeight: '700', letterSpacing: 3 },
  subtitle:   { color: '#8888aa', fontSize: 12 },
  buttons:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button:     { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#1c1c28' },
  buttonText: { color: '#f0f0f5', fontSize: 14 },
  log:        { borderRadius: 12, backgroundColor: '#12121a', padding: 12, gap: 4 },
  line:       { color: '#f0f0f5', fontSize: 13, lineHeight: 18 },
});
