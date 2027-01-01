// An embedded forecast should still work when the browser blocks site storage.
export function getStorage(host, name) {
  try {
    const storage = host[name];
    if (storage) return storage;
  } catch { /* Keep preferences only until the monitor reloads. */ }
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
}

export const localStorage = getStorage(globalThis.window ?? {}, 'localStorage');
export const sessionStorage = getStorage(globalThis.window ?? {}, 'sessionStorage');
