import '@testing-library/jest-dom/vitest';

// jsdom does not implement scrollIntoView.
Element.prototype.scrollIntoView = () => {};

function createMemoryStorage() {
  const items = new Map();
  return {
    get length() {
      return items.size;
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(String(key)) ?? null,
    setItem: (key, value) => {
      items.set(String(key), String(value));
    },
    removeItem: (key) => {
      items.delete(String(key));
    },
    clear: () => items.clear(),
  };
}

// Recent Node versions define their own global localStorage, which shadows jsdom's.
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: createMemoryStorage(),
});
