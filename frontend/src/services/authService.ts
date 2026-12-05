import { apiJson, apiVoid } from "../api/client";
import { isRecord } from "../api/json";

interface Credentials {
  email: string;
  password: string;
}

function readToken(value: unknown): string | null {
  return isRecord(value) && typeof value.token === "string" && value.token.trim().length > 0
    ? value.token
    : null;
}

export function login(credentials: Credentials, signal?: AbortSignal): Promise<string | null> {
  return authenticate("login", credentials, signal);
}

export function register(credentials: Credentials, signal?: AbortSignal): Promise<string | null> {
  return authenticate("register", credentials, signal);
}

export function logout(): Promise<void> {
  return apiVoid("/auth/logout", { method: "POST" });
}

function authenticate(action: "login" | "register", { email, password }: Credentials, signal?: AbortSignal): Promise<string | null> {
  return apiJson(`/auth/${action}`, readToken, {
    method: "POST",
    json: { email, password },
    auth: false,
    signal: signal ?? null,
  });
}
