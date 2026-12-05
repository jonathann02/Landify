import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { isRecord } from "../src/api/json";
import { LanguageProvider } from "../src/i18n/LanguageProvider";
import { SiteEditorPage } from "../src/pages/SiteEditorPage";
import { deferred, mockHttp, sectionDto, siteDto } from "./fixtures";

function renderEditor() {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={["/sites/site-1/editor"]}>
        <Routes><Route path="/sites/:siteId/editor" element={<SiteEditorPage />} /></Routes>
      </MemoryRouter>
    </LanguageProvider>,
  );
}

function order() {
  const canvas = screen.getByRole("region", { name: "Canvas" });
  return within(canvas).queryAllByRole("heading", { level: 3 }).map(heading => heading.textContent);
}

describe("site editor interactions", () => {
  it("announces loading and then selects and renders the loaded section", async () => {
    const response = deferred<Response>();
    mockHttp(() => response.promise);
    renderEditor();
    expect(screen.getByRole("status").textContent).toMatch(/loading/i);
    response.resolve(Response.json(siteDto([sectionDto()])));
    expect(await screen.findByRole("heading", { name: "Test campaign" })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Heading" }).value).toBe("Original heading");
    expect(order()).toEqual(["Hero section"]);
  });

  it("shows a load error instead of exposing editing controls for an unavailable site", async () => {
    mockHttp(() => new Response(null, { status: 404 }));
    renderEditor();
    expect((await screen.findByRole("alert")).textContent).toMatch(/could not be loaded/i);
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it("adds a section by keyboard, focuses its labelled inspector and persists edits", async () => {
    const user = userEvent.setup();
    const requests: unknown[] = [];
    mockHttp(async request => {
      if (request.method === "GET") return Response.json(siteDto());
      const body: unknown = await request.json();
      requests.push(body);
      if (request.method === "POST") return Response.json(sectionDto());
      if (request.method === "PUT") return Response.json(sectionDto("hero-1", 0, "Updated by editor"));
      return new Response(null, { status: 405 });
    });
    renderEditor();
    const add = await screen.findByRole("button", { name: "Add Hero section" });
    add.focus();
    await user.keyboard("{Enter}");
    const heading = await screen.findByRole<HTMLInputElement>("textbox", { name: "Heading" });
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Section settings" }));
    await user.clear(heading);
    await user.type(heading, "Updated by editor");
    expect(within(screen.getByRole("region", { name: "Canvas" })).getByText("Updated by editor")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Hero section was saved.", { selector: '[role="status"]' });
    expect(requests[0]).toMatchObject({ type: "hero", sortOrder: 0 });
    const update = requests[1];
    if (!isRecord(update) || typeof update.contentJson !== "string") throw new Error("Missing section update.");
    expect(update.type).toBe("hero");
    const content: unknown = JSON.parse(update.contentJson);
    expect(content).toMatchObject({ heading: "Updated by editor" });
  });

  it("associates invalid CTA feedback with its labelled field and prevents saving", async () => {
    const user = userEvent.setup();
    const mock = mockHttp(() => Response.json(siteDto([sectionDto()])));
    renderEditor();
    const address = await screen.findByRole("textbox", { name: "Link address" });
    await user.type(screen.getByRole("textbox", { name: "Link label" }), "Contact support");
    await user.type(address, "https://");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Enter a valid link address");
    expect(address.getAttribute("aria-invalid")).toBe("true");
    const describedBy = address.getAttribute("aria-describedby")?.split(" ");
    expect(describedBy).toContain(alert.id);
    await waitFor(() => expect(document.activeElement).toBe(address));
    expect(mock).toHaveBeenCalledOnce();
  });

  it("keeps the draft after failed saving and lets the user retry", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    mockHttp(request => {
      if (request.method === "GET") return Response.json(siteDto([sectionDto()]));
      return ++attempts === 1
        ? new Response(null, { status: 422 })
        : Response.json(sectionDto("hero-1", 0, "Retry draft"));
    });
    renderEditor();
    const field = await screen.findByRole<HTMLInputElement>("textbox", { name: "Heading" });
    await user.clear(field);
    await user.type(field, "Retry draft");
    const save = screen.getByRole("button", { name: "Save changes" });
    await user.click(save);
    expect((await screen.findByRole("alert")).textContent).toContain("The section could not be saved");
    expect(field.value).toBe("Retry draft");
    await user.click(save);
    await screen.findByText("Hero section was saved.", { selector: '[role="status"]' });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(attempts).toBe(2);
  });

  it("edits one feature item and preserves the other item through the section API", async () => {
    const user = userEvent.setup();
    const items = [{ title: "First", description: "Existing details" }, { title: "Second", description: "Unchanged details" }];
    const feature = {
      ...sectionDto("features-1", 0, "Feature group", "features"),
      contentJson: JSON.stringify({ heading: "Feature group", subheading: "", items }),
    };
    let update: unknown;
    mockHttp(async request => {
      if (request.method === "GET") return Response.json(siteDto([feature]));
      update = await request.json();
      if (!isRecord(update) || typeof update.contentJson !== "string") return new Response(null, { status: 400 });
      return Response.json({ ...feature, contentJson: update.contentJson });
    });
    renderEditor();
    const detail = await screen.findByRole("textbox", { name: "Description 1" });
    await user.clear(detail);
    await user.type(detail, "New details");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Features was saved.", { selector: '[role="status"]' });
    expect(update).toEqual({
      type: "features", sortOrder: 0,
      expectedUpdatedAt: feature.updatedAt,
      contentJson: JSON.stringify({
        heading: "Feature group", subheading: "",
        items: [{ title: "First", description: "New details" }, items[1]],
      }),
    });
  });

  it("shows optimistic movement and restores order and the latest draft after a failed request", async () => {
    const user = userEvent.setup();
    const reorder = deferred<Response>();
    const feature = { ...sectionDto("features-1", 1, "Features", "features"), contentJson: '{"heading":"Features","items":[]}' };
    mockHttp(request => {
      if (request.method === "GET") return Response.json(siteDto([sectionDto(), feature]));
      return reorder.promise;
    });
    renderEditor();
    const move = await screen.findByRole("button", { name: "Move Features up, position 2" });
    expect(screen.getByRole("button", { name: "Move Hero section up, position 1" }).getAttribute("aria-disabled")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Edit Features, position 2" }));
    move.focus();
    await user.keyboard("{Enter}");
    expect(order()).toEqual(["Features", "Hero section"]);
    expect(screen.getByRole("button", { name: "Publish" }).getAttribute("aria-disabled")).toBe("true");
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Heading" });
    await user.clear(field);
    await user.type(field, "Draft during reorder");
    reorder.resolve(new Response(null, { status: 500 }));
    expect((await screen.findByRole("alert")).textContent).toContain("The previous order was restored");
    expect(order()).toEqual(["Hero section", "Features"]);
    expect(field.value).toBe("Draft during reorder");
  });

  it("retains a conflicting draft and explicitly reloads the committed section", async () => {
    const user = userEvent.setup();
    let loads = 0;
    mockHttp(request => {
      if (request.method === "GET") return Response.json(siteDto([sectionDto("hero-1", 0, ++loads === 1 ? "Original" : "Stored elsewhere")]));
      return Response.json({ title: "Changes conflict with the current version." }, { status: 409 });
    });
    renderEditor();
    const field = await screen.findByRole<HTMLInputElement>("textbox", { name: "Heading" });
    await user.clear(field);
    await user.type(field, "Draft to preserve");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect((await screen.findByRole("alert")).textContent).toContain("This site changed in another session");
    expect(field.value).toBe("Draft to preserve");
    await user.click(screen.getByRole("button", { name: "Reload site" }));
    const refreshed = await screen.findByRole<HTMLInputElement>("textbox", { name: "Heading" });
    expect(refreshed.value).toBe("Stored elsewhere");
  });
});
