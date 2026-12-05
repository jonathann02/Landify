import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// Only browser tests may make network requests. Component tests stub the HTTP boundary.
beforeEach(() => {
  if (typeof window === "undefined") {
    const storage = new Map<string, string>();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      removeItem: (key: string) => storage.delete(key),
    });
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
  } else {
    localStorage.clear();
    sessionStorage.clear();
  }
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(new Error("Unexpected test HTTP request")));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
