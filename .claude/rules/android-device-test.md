# Android On-Device Test & Cookie-Auth Fallback

Follow-along procedure for running Atlas on a real Android device, plus the **reversible**
CapacitorHttp fallback for the WebView cookie-auth risk. Migrated here from the old root
`ANDROID_DEVICE_TEST.md`. This is Phase A of [store-launch.md](store-launch.md) and the
on-device verification item in its Phase 5.

---

## What's already wired

| Thing | Value |
|---|---|
| App ID | `com.benbarshai.atlas` |
| Production API | `https://fitness-app-f1xe.vercel.app` (baked in via `client/.env.production`) |
| WebView origin (Android) | `https://localhost` (from `androidScheme: 'https'`) — already in server CORS allow-list |
| Auth | httpOnly cookies: access token (15m) + refresh token (7d), `SameSite=None; Secure` |
| CapacitorHttp | **OFF** (default) — coach SSE streaming works only while it stays off |

The native build always talks to **production**; `localhost:3001` is dev-only and never in the
shipped bundle (verified: no `localhost`/LAN-IP refs in `dist`). See [capacitor.md](capacitor.md).

---

## 1. Build → sync → run (literal commands)

Run from `client/`:

```bash
npm run build          # production web build (reads .env.production automatically)
npx cap sync android   # copy dist/ into the Android project + update plugins
npx cap open android   # open in Android Studio (must be installed)
```

In **Android Studio**: pick the connected device/emulator, press **Run ▶** (`Shift+F10`).
First Gradle sync takes a few minutes. Re-run `build` + `sync` after **any** web change.

**Connect a real phone:** enable *Developer options → USB debugging*, plug in via USB, accept
the prompt; the device appears in the Android Studio device list.

> Android Studio is a free, separate install (https://developer.android.com/studio) — it is
> NOT the $25 Play account. Building/running locally needs no store account.

---

## 2. On-device test checklist (do FIRST, before touching any config)

The decision point. **Do not enable CapacitorHttp unless a box below fails.** Android's
Chromium WebView usually handles `SameSite=None; Secure` cross-site cookies fine (the cookie
problem is mainly iOS/WKWebView, out of scope) — so it may just work with no fallback.

### Core auth-persistence loop
- [ ] **Login works** — sign in; you land on the app (not bounced to sign-in).
- [ ] **Log a set** — start/quick workout → log one set → saves (appears in the session).
- [ ] **Open the AI coach** — Coach tab → send a message → reply **streams token-by-token**
      (not all at once). *(Canary for CapacitorHttp being OFF.)*
- [ ] **Kill & reopen** — fully swipe-close from recents → relaunch → **still logged in**. The cookie-persistence test.
- [ ] **Survives token expiry** — background ~16+ min (access token is 15m), reopen, do an
      action → works (silent refresh via the 7-day refresh cookie, no forced logout).

### Secondary
- [ ] **Photo share card** — share a workout → Photo card → "Add photo" → system **photo
      picker** opens and the image appears (validates the media permission).
- [ ] **No mixed-content / network errors** — watch `chrome://inspect` for blocked requests / CORS errors.

### Debugging the WebView
Plug in the phone, open **`chrome://inspect`** in desktop Chrome → "inspect" the Atlas WebView
for full DevTools. Check `Set-Cookie` on login, cookies survive relaunch (Application → Cookies),
and `/api/auth/me` returns 200 after relaunch (not 401).

---

## 3. Fallback — ONLY if auth fails on device

**Trigger:** login does **not** persist across restart, or every authed call 401s on device
though the same account works in a browser → the WebView isn't sending the cross-site cookie.
Fix is `CapacitorHttp` (routes `fetch` through native HTTP + native cookie jar).

⚠️ **Cost:** CapacitorHttp **buffers whole responses** — breaks the coach's streaming
(`res.body.getReader()` in `CoachPage.jsx`) and can drop the custom `X-Conversation-Id` /
`X-Monthly-Message-Count` headers. So protect the coach separately (below). Everything here is
fully reversible (config + a few lines), undone by deleting them and re-syncing.

### Plan A — quick, accept coach buffering

In `client/capacitor.config.ts` add the plugin block, then `npx cap sync android`:

```ts
plugins: {
  CapacitorHttp: { enabled: true },   // native HTTP + native cookie jar
  SplashScreen: { /* ...existing, unchanged... */ },
},
```

Re-run section 2. Auth should persist; coach still **answers** but arrives **all at once** (no
token streaming) — acceptable interim. **Revert:** delete the line, `npx cap sync android`.

### Plan B — keep CapacitorHttp AND preserve coach streaming

Let CapacitorHttp handle normal JSON/auth calls (cookies persist), but route **only** the coach
streaming request through the WebView's original `fetch`.

1. Keep Plan A config.
2. Capture the un-patched fetch **before** Capacitor patches `window.fetch`. Top of `client/src/main.jsx`:
   ```js
   if (typeof window !== 'undefined' && !window.__webFetch) {
     window.__webFetch = window.fetch.bind(window);
   }
   ```
   > Capacitor injects its bridge before app JS, so `window.fetch` may already be patched here.
   > If the coach call below is still buffered on-device, the capture was too late → fall back to Plan A.
3. In `client/src/pages/CoachPage.jsx` swap the coach request (~line 101) to the preserved fetch:
   ```js
   const streamFetch = window.__webFetch ?? fetch;
   const res = await streamFetch(
     `${import.meta.env.VITE_API_URL}/api/coach/chat`,
     {
       method: 'POST',
       credentials: 'include',
       headers: { 'Content-Type': 'application/json' },
       body: JSON.stringify({ messages: history, conversation_id: conversationId }),
     },
   );
   ```
   The rest of the handler (`res.body.getReader()`, header reads, 403/429 branches) stays unchanged.
4. `npx cap sync android`, re-test. **Verify:** if the coach call now 401s (WebView jar lacks the
   cookie the native jar holds), Plan B isn't viable on this device — revert step 3, ship Plan A.

**Revert Plan B:** undo `CoachPage.jsx`, remove the `main.jsx` snippet, remove the config line, `npx cap sync android`.

---

## 4. Decision summary

```
Run section 2 checklist
        │
        ├─ all pass ─────────────► ship as-is. CapacitorHttp stays OFF. (most likely on Android)
        │
        └─ auth doesn't persist ─► Plan A (CapacitorHttp on)
                                        ├─ coach buffering OK ──► ship Plan A
                                        └─ need streaming ─────► Plan B (verify coach still auths)
```
