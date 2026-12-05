import { vi } from "vitest";

const timestamp = "2026-01-03T19:31:12Z";

export function sectionDto(id = "hero-1", sortOrder = 0, heading = "Original heading", type = "hero") {
  return {
    id,
    siteId: "site-1",
    sortOrder,
    type,
    contentJson: JSON.stringify({ heading, subheading: "", ctaLabel: "", ctaUrl: "" }),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function siteDto(sections: ReturnType<typeof sectionDto>[] = []) {
  return {
    id: "site-1",
    userId: "owner",
    name: "Test campaign",
    slug: null,
    isPublished: false,
    theme: "launch",
    createdAt: timestamp,
    updatedAt: timestamp,
    sections,
  };
}

export function mockHttp(handle: (request: Request) => Response | Promise<Response>) {
  const mock = vi.fn<typeof fetch>((input, init) => Promise.resolve(handle(new Request(input, {
    ...init,
    // Node's Request does not accept a signal from jsdom's realm.
    signal: typeof document === "undefined" ? init?.signal ?? null : null,
  }))));
  vi.stubGlobal("fetch", mock);
  return mock;
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => { resolve = settle; });
  return { promise, resolve };
}
