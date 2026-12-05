// @vitest-environment node
import { describe, expect, it } from "vitest";
import { apiJson, ApiHttpError, ApiNetworkError, ApiResponseError, apiVoid } from "../src/api/client";
import { deferred, mockHttp } from "./fixtures";

describe("HTTP client", () => {
  it("adds the bearer token and JSON headers and decodes vendor JSON", async () => {
    sessionStorage.setItem("landify_token", "local-test-token");
    const mock = mockHttp(async request => {
      expect(new URL(request.url).pathname).toBe("/api/example");
      expect(request.headers.get("Authorization")).toBe("Bearer local-test-token");
      expect(request.headers.get("Content-Type")).toBe("application/json");
      expect(await request.json()).toEqual({ count: 0 });
      return Response.json({ accepted: true }, { status: 201, headers: { "Content-Type": "application/vnd.landify+json; charset=UTF-8" } });
    });
    await expect(apiJson("/example", value => value, { method: "POST", json: { count: 0 } })).resolves.toEqual({ accepted: true });
    expect(mock).toHaveBeenCalledOnce();
  });

  it("keeps FormData boundaries and does not attach credentials to anonymous calls", async () => {
    sessionStorage.setItem("landify_token", "local-test-token");
    const data = new FormData();
    data.set("name", "test");
    mockHttp(request => {
      expect(request.headers.get("Content-Type")).toMatch(/^multipart\/form-data; boundary=/);
      expect(request.headers.has("Authorization")).toBe(false);
      expect(request.headers.get("Accept")).toBe("text/plain");
      return new Response(null, { status: 204 });
    });
    await expect(apiVoid("/example", { method: "POST", body: data, auth: false, headers: { Accept: "text/plain" } })).resolves.toBeUndefined();
  });

  it("preserves structured validation errors and the actual HTTP status", async () => {
    mockHttp(() => Response.json({
      status: 400, title: "Validation failed", errors: { name: ["Required"] },
    }, { status: 422, headers: { "Content-Type": "application/problem+json" } }));
    await expect(apiVoid("/example")).rejects.toMatchObject({
      name: "ApiHttpError", status: 422, message: "HTTP 422", details: { errors: { name: ["Required"] } },
    });
  });

  it.each([
    { body: "<html>", media: "text/html", status: 502 },
    { body: "{invalid", media: "application/json", status: 503 },
    { body: null, media: "application/json", status: 401 },
  ])("retains HTTP $status if its response body is unusable", async ({ body, media, status }) => {
    mockHttp(() => new Response(body, { status, headers: { "Content-Type": media } }));
    const request = apiVoid("/example");
    await expect(request).rejects.toBeInstanceOf(ApiHttpError);
    await expect(request).rejects.toMatchObject({ status });
  });

  it.each([
    { body: "ok", media: "text/plain" },
    { body: "{invalid", media: "application/json" },
    { body: "", media: "application/json" },
  ])("rejects an invalid successful JSON response ($media, $body)", async ({ body, media }) => {
    mockHttp(() => new Response(body, { headers: { "Content-Type": media } }));
    await expect(apiJson("/example", value => value)).rejects.toBeInstanceOf(ApiResponseError);
  });

  it("preserves the underlying network error", async () => {
    const underlying = new TypeError("fetch failed");
    mockHttp(() => { throw underlying; });
    const request = apiVoid("/example");
    await expect(request).rejects.toBeInstanceOf(ApiNetworkError);
    await expect(request).rejects.toHaveProperty("cause", underlying);
  });

  it("reports a broken JSON body stream as a network error", async () => {
    mockHttp(() => new Response(new ReadableStream({
      start(controller) { controller.error(new TypeError("Stream closed")); },
    }), { headers: { "Content-Type": "application/json" } }));
    await expect(apiJson("/example", value => value)).rejects.toBeInstanceOf(ApiNetworkError);
  });

  it("never dispatches a pre-aborted request and preserves its reason", async () => {
    const mock = mockHttp(() => new Response(null, { status: 204 }));
    const controller = new AbortController();
    const reason = new Error("test cancellation");
    controller.abort(reason);
    await expect(apiVoid("/example", { signal: controller.signal })).rejects.toBe(reason);
    expect(mock).not.toHaveBeenCalled();
  });

  it("does not turn in-flight cancellation into a network failure", async () => {
    mockHttp(request => new Promise<Response>((_, reject) => {
      request.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    }));
    const controller = new AbortController();
    const pending = apiVoid("/example", { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("removes the rejected session while preserving a replacement session", async () => {
    sessionStorage.setItem("landify_token", "first-session");
    const response = deferred<Response>();
    mockHttp(() => response.promise);
    const pending = apiVoid("/example");
    sessionStorage.setItem("landify_token", "replacement");
    response.resolve(new Response(null, { status: 401 }));
    await expect(pending).rejects.toMatchObject({ status: 401 });
    expect(sessionStorage.getItem("landify_token")).toBe("replacement");

    await expect(apiVoid("/example")).rejects.toMatchObject({ status: 401 });
    expect(sessionStorage.getItem("landify_token")).toBeNull();
  });

  it("omits cookies and prevents redirects for authenticated requests", async () => {
    sessionStorage.setItem("landify_token", "local-test-token");
    mockHttp(request => {
      expect(request.credentials).toBe("omit");
      expect(request.redirect).toBe("error");
      return new Response(null, { status: 204 });
    });
    await expect(apiVoid("/example")).resolves.toBeUndefined();
  });
});
