const tokenKey = "landify_token";

export function getAuthToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem(tokenKey);
}

export function setAuthToken(token: string): void {
  localStorage.setItem(tokenKey, token);
}

export function clearAuthToken(): void {
  localStorage.removeItem(tokenKey);
}
