import { describe, expect, it } from "vitest";
import { readEditorDragData } from "../src/editor/editorDragData";
import { getSectionLink } from "../src/sections/sectionLink";
import { DEFAULT_SECTIONS, SECTION_TYPES } from "../src/sections/sectionTypes";
import { decodeSection } from "../src/services/sectionDto";
import { createSection, updateSection } from "../src/services/sectionService";
import { getPublicSiteBySlug } from "../src/services/siteService";
import { mockHttp, sectionDto, siteDto } from "./fixtures";

describe("section data at the HTTP boundary", () => {
  it.each(SECTION_TYPES)("decodes the published %s defaults with the matching variant", (type) => {
    const data = decodeSection({
      ...sectionDto(),
      type,
      contentJson: JSON.stringify(DEFAULT_SECTIONS[type].content),
    });
    expect(data.type).toBe(type);
    expect(data.content).toEqual(DEFAULT_SECTIONS[type].content);
  });

  it("normalizes legacy feature fields without losing extension data", () => {
    const section = decodeSection({
      ...sectionDto(), type: "features",
      contentJson: '{"heading":7,"extension":true,"items":[null,{"title":"Kept","icon":false,"extra":42}]}',
    });
    expect(section.content).toEqual({
      heading: "", subheading: "", extension: true,
      items: [{ title: "Kept", description: "", extra: 42 }],
    });
  });

  it.each(["{broken", "[]", "false", "null", ""])("marks invalid known JSON %j without discarding section identity", (contentJson) => {
    expect(decodeSection({ ...sectionDto(), contentJson })).toMatchObject({ id: "hero-1", type: "hero", content: null });
  });

  it("retains the source type for unsupported legacy sections", () => {
    expect(decodeSection({ ...sectionDto(), type: "quote" })).toMatchObject({
      type: "unsupported", sourceType: "quote", content: null,
    });
  });

  it.each([{ sortOrder: 1.5 }, { updatedAt: "invalid" }, { id: "" }, { type: null }])("rejects malformed metadata %j", (patch) => {
    expect(() => decodeSection({ ...sectionDto(), ...patch })).toThrow("Expected a section");
  });

  it("serializes the matching section payload and rejects the wrong write id", async () => {
    const mock = mockHttp(async (request) => {
      expect(request.method).toBe("PUT");
      expect(await request.json()).toEqual({
        type: "cta", sortOrder: 3, contentJson: JSON.stringify(DEFAULT_SECTIONS.cta.content),
      });
      return Response.json({ ...sectionDto("other"), ...DEFAULT_SECTIONS.cta, contentJson: JSON.stringify(DEFAULT_SECTIONS.cta.content) });
    });
    await expect(updateSection("site-1", "expected", { ...DEFAULT_SECTIONS.cta, sortOrder: 3 })).rejects.toMatchObject({
      name: "ApiResponseError",
    });
    expect(mock).toHaveBeenCalledOnce();
  });

  it("sends defaults on creation and rejects a different section type in the response", async () => {
    mockHttp(async request => {
      expect(await request.json()).toEqual({
        type: "features", sortOrder: 0, contentJson: JSON.stringify(DEFAULT_SECTIONS.features.content),
      });
      return Response.json(sectionDto());
    });
    await expect(createSection("site-1", { type: "features", sortOrder: 0 })).rejects.toMatchObject({ name: "ApiResponseError" });
  });

  it("decodes and sorts public sections without adding the stored credential", async () => {
    sessionStorage.setItem("landify_token", "local-test-token");
    mockHttp(request => {
      expect(request.headers.has("Authorization")).toBe(false);
      return Response.json(siteDto([sectionDto("later", 3), sectionDto("first", 0)]));
    });
    expect((await getPublicSiteBySlug("campaign")).sections.map(section => section.id)).toEqual(["first", "later"]);
  });
});

describe("editor input boundaries", () => {
  it.each(["#", "", "https://", "javascript:void(0)", "mailto:", "relative path"])("does not render a link for %j", (value) => {
    expect(getSectionLink(value)).toBeUndefined();
  });

  it.each(["/contact", "#pricing", "https://example.test", "mailto:hello@example.test", "tel:+461234567"])("preserves valid link %j", (value) => {
    expect(getSectionLink(value)).toBe(value);
  });

  it("accepts canvas and known palette sources and rejects unknown palette items", () => {
    expect(readEditorDragData({ from: "canvas" })).toEqual({ from: "canvas" });
    expect(readEditorDragData({ from: "palette", sectionType: "cta" })).toEqual({ from: "palette", sectionType: "cta" });
    expect(readEditorDragData({ from: "palette", sectionType: "legacy" })).toBeUndefined();
    expect(readEditorDragData(null)).toBeUndefined();
  });
});
