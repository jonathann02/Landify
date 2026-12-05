import { API_BASE_URL } from "../config/api";
import { getAuthToken } from "./authToken";
import { isRecord, type JsonValue } from "./json";

type RequestOptions = Omit<RequestInit, "body"> & { auth?: boolean } & (
  | { json: JsonValue; body?: never }
  | { body?: BodyInit | null; json?: never }
);

export class ApiHttpError extends Error {
  readonly status: number;
  readonly details: Record<string, unknown> | undefined;

  constructor(response: Response, details?: Record<string, unknown>) {
    const message = [details?.message, details?.error, details?.detail, details?.title]
      .find((value): value is string => typeof value === "string" && value.trim().length > 0);
    super(message ?? (response.statusText || `HTTP ${response.status}`));
    this.name = "ApiHttpError";
    this.status = response.status;
    this.details = details;
  }
}

export class ApiNetworkError extends Error {
  constructor(cause: unknown) {
    super("Could not communicate with the API.", { cause });
    this.name = "ApiNetworkError";
  }
}

export class ApiResponseError extends Error {
  readonly status: number;

  constructor(status: number, message: string, cause?: unknown) {
    super(message, { cause });
    this.name = "ApiResponseError";
    this.status = status;
  }
}

export function hasHttpStatus(error: unknown, status: number): error is ApiHttpError {
  return error instanceof ApiHttpError && error.status === status;
}

function isJson(response: Response): boolean {
  const mediaType = response.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  return mediaType === "application/json" || mediaType?.endsWith("+json") === true;
}

async function receive<T>(operation: () => Promise<T>, signal?: AbortSignal | null): Promise<T> {
  signal?.throwIfAborted();
  try {
    const result = await operation();
    signal?.throwIfAborted();
    return result;
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiNetworkError(error);
  }
}

async function request(path: `/${string}`, options: RequestOptions): Promise<Response> {
  const { auth = true, body, json, headers: requestHeaders, ...init } = options;
  const headers = new Headers(requestHeaders);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (auth && !headers.has("Authorization")) {
    const token = getAuthToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  if (json !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const requestBody = json === undefined ? body : JSON.stringify(json);
  const response = await receive(() => fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    body: requestBody ?? null,
  }), init.signal);
  if (response.ok) return response;

  let details: Record<string, unknown> | undefined;
  if (isJson(response)) {
    try {
      const text = await receive(() => response.text(), init.signal);
      const value: unknown = JSON.parse(text);
      if (isRecord(value)) details = value;
    } catch (error) {
      init.signal?.throwIfAborted();
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      // The HTTP status still describes a failure even if its error body cannot be read.
    }
  }
  throw new ApiHttpError(response, details);
}

export async function apiJson<T>(
  path: `/${string}`,
  decode: (value: unknown) => T,
  options: RequestOptions = {},
): Promise<T> {
  const response = await request(path, options);
  if (!isJson(response)) throw new ApiResponseError(response.status, "Expected a JSON response.");

  const text = await receive(() => response.text(), options.signal);
  try {
    const value: unknown = JSON.parse(text);
    return decode(value);
  } catch (error) {
    throw new ApiResponseError(response.status, "Invalid JSON response from the API.", error);
  }
}

export async function apiVoid(path: `/${string}`, options: RequestOptions = {}): Promise<void> {
  await request(path, options);
}
