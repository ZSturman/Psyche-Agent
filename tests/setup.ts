import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll } from 'vitest';
import { cleanup } from '@testing-library/react';

// Node 22+ ships an experimental `localStorage` global that resolves to
// `undefined` unless launched with `--localstorage-file`. That shadows the
// jsdom window.localStorage, breaking storage tests. Install a simple
// in-memory polyfill on both globalThis and window before any test runs.
function createMemoryStorage(): Storage {
  let store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store = new Map();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  return storage;
}

beforeAll(() => {
  const memory = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: memory,
    writable: true,
  });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: memory,
      writable: true,
    });
  }
});

afterEach(() => {
  cleanup();
});
