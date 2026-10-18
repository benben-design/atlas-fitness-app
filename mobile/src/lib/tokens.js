// mobile/src/lib/tokens.js
// ─────────────────────────────────────────────────────────────
// The two auth tokens, kept in expo-secure-store (encrypted with a key held in the Android
// Keystore). They replace the web's httpOnly cookies. The access token is also cached in
// memory, so a request does not read secure storage every time.
// The expo-secure-store config plugin keeps these values out of Android backups: a restored
// copy could not be decrypted on another device, so the user simply signs in again there.
// ─────────────────────────────────────────────────────────────
import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY  = 'atlas_access_token';
const REFRESH_KEY = 'atlas_refresh_token';

let accessToken = null;
let loading     = null;

// Reads the stored access token into memory once per app launch.
export function loadTokens() {
  if (!loading) {
    loading = SecureStore.getItemAsync(ACCESS_KEY).then(token => {
      accessToken = token;
      return token;
    });
  }
  return loading;
}

export function getAccessToken() {
  return accessToken;
}

export function getRefreshToken() {
  return SecureStore.getItemAsync(REFRESH_KEY);
}

export async function hasStoredSession() {
  return Boolean(await getRefreshToken());
}

// Saves what the server returned: both tokens after login / register, only the access token
// after a refresh (the refresh token is not rotated, as on the web).
export async function saveTokens({ access_token, refresh_token }) {
  accessToken = access_token;
  loading     = Promise.resolve(access_token);
  await SecureStore.setItemAsync(ACCESS_KEY, access_token);
  if (refresh_token) await SecureStore.setItemAsync(REFRESH_KEY, refresh_token);
}

export async function clearTokens() {
  accessToken = null;
  loading     = Promise.resolve(null);
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}
