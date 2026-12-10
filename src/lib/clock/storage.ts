// Saving clock state in localStorage. Bad or missing values fall back to a default.

export function load<T>(key: string, validate: (raw: unknown) => T | null, fallback: () => T): T {
  try {
    return validate(JSON.parse(localStorage.getItem(key) ?? 'null')) ?? fallback();
  } catch {
    return fallback();
  }
}

export function save(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}
