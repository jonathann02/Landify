import { apiJson } from "../api/client";
import { isRecord } from "../api/json";

interface Credentials {
  email: string;
  password: string;
}

function readToken(value: unknown): string | null {
  return isRecord(value) && typeof value.token === "string" ? value.token : null;
}

export function login(credentials: Credentials, signal?: AbortSignal): Promise<string | null> {
  return authenticate("login", credentials, signal);
}

export function register(credentials: Credentials, signal?: AbortSignal): Promise<string | null> {
  return authenticate("register", credentials, signal);
}

function authenticate(action: "login" | "register", credentials: Credentials, signal?: AbortSignal): Promise<string | null> {
  return apiJson(`/auth/${action}`, readToken, { method: "POST", json: credentials, auth: false, signal });
}
