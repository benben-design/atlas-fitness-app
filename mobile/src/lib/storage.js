// mobile/src/lib/storage.js
// ─────────────────────────────────────────────────────────────
// localStorage for React Native. The web reads localStorage synchronously, often during
// render (Home's "Continue workout", the active workout restore), so the app keeps the same
// keys and string values in AsyncStorage and serves reads from a memory copy. loadStorage()
// fills that copy once at startup, while the loading screen is up. Writes update the copy at
// once and are persisted in the background, in call order.
// ─────────────────────────────────────────────────────────────
import AsyncStorage from '@react-native-async-storage/async-storage';

const cache = new Map();
let writes = Promise.resolve();

export async function loadStorage() {
  try {
    const keys  = await AsyncStorage.getAllKeys();
    const pairs = await AsyncStorage.multiGet(keys);
    for (const [key, value] of pairs) {
      if (value !== null) cache.set(key, value);
    }
  } catch (err) {
    if (__DEV__) console.warn('[storage] load failed:', err);
  }
}

function persist(write) {
  writes = writes.then(write).catch(err => {
    if (__DEV__) console.warn('[storage] write failed:', err);
  });
}

// Same contract as window.localStorage: string values, null for a missing key.
export const storage = {
  getItem(key) {
    return cache.has(key) ? cache.get(key) : null;
  },
  setItem(key, value) {
    const text = String(value);
    cache.set(key, text);
    persist(() => AsyncStorage.setItem(key, text));
  },
  removeItem(key) {
    cache.delete(key);
    persist(() => AsyncStorage.removeItem(key));
  },
};
