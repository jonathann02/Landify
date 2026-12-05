const tokenKey = "landify_token";
const listeners = new Set<() => void>();

export function getAuthToken(): string | null {
  try {
    return typeof window === "undefined" ? null : sessionStorage.getItem(tokenKey);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  sessionStorage.setItem(tokenKey, token);
  listeners.forEach((listener) => listener());
}

export function clearAuthToken(expected = getAuthToken()): void {
  if (!expected || expected !== getAuthToken()) return;
  sessionStorage.removeItem(tokenKey);
  listeners.forEach((listener) => listener());
}

export function subscribeToAuthToken(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function removeLegacyAuthToken(): void {
  try {
    localStorage.removeItem(tokenKey);
  } catch {
    // Storage can be disabled. Legacy credentials are never read.
  }
}
