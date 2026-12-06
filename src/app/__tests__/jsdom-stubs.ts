/**
 * Minimal browser-API stubs for jsdom (Tahap 4B).
 *
 * jsdom does not implement `IntersectionObserver` or `window.matchMedia`, which
 * `framer-motion` (used by the public dashboard) touches on render. Import this
 * module FIRST so the stubs exist before React/framer-motion are evaluated.
 *
 * No-op only: these tests assert static content (cards, hrefs, copy), never
 * viewport-driven animation behaviour.
 */

class NoopIntersectionObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): unknown[] {
    return [];
  }
}

(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver =
  NoopIntersectionObserver;

Object.defineProperty(window, "matchMedia", {
  writable: true,
  configurable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

// Node 25+ ships its own global `localStorage` (Web Storage). Without
// `--localstorage-file` its getter returns `undefined`, and it shadows jsdom's
// storage in the vitest jsdom environment. Restore jsdom's real Storage when
// that happens; fall back to an in-memory Storage otherwise.
function createMemoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key: string) => (items.has(key) ? (items.get(key) as string) : null),
    key: (index: number) => Array.from(items.keys())[index] ?? null,
    removeItem: (key: string) => {
      items.delete(key);
    },
    setItem: (key: string, value: string) => {
      items.set(key, String(value));
    },
  };
}

for (const name of ["localStorage", "sessionStorage"] as const) {
  if (window[name] !== undefined) continue;
  const dom = (globalThis as { jsdom?: { window: Window } }).jsdom;
  const storage = dom?.window[name] ?? createMemoryStorage();
  Object.defineProperty(globalThis, name, {
    configurable: true,
    writable: true,
    value: storage,
  });
  if (window !== (globalThis as unknown)) {
    Object.defineProperty(window, name, { configurable: true, writable: true, value: storage });
  }
}

export {};
