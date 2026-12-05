import { apiJson, apiVoid } from "../api/client";
import { decodeArray, isRecord } from "../api/json";
import { SECTION_DEFINITIONS, type SectionContent, type SectionType } from "../sections/sectionTypes";

interface SectionDto {
  id: string;
  siteId: string;
  type: string;
  sortOrder: number;
  contentJson: string;
  createdAt: string;
  updatedAt: string;
}

export interface Section extends SectionDto {
  content: SectionContent | null;
}

interface SectionPayload {
  type: string;
  sortOrder: number;
  content?: SectionContent;
  contentJson?: string;
}

function isSectionType(type: string): type is SectionType {
  return Object.hasOwn(SECTION_DEFINITIONS, type);
}

function isSectionDto(value: unknown): value is SectionDto {
  return isRecord(value)
    && typeof value.id === "string"
    && typeof value.siteId === "string"
    && typeof value.type === "string"
    && typeof value.sortOrder === "number"
    && typeof value.contentJson === "string"
    && typeof value.createdAt === "string"
    && typeof value.updatedAt === "string";
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function parseContent({ contentJson, type }: SectionDto): SectionContent | null {
  if (!isSectionType(type)) return null;

  let value: unknown;
  try {
    value = JSON.parse(contentJson);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;

  // Older sections can omit fields. Preserve their additional properties when editing.
  const content = { ...value, heading: text(value.heading), subheading: text(value.subheading) };
  switch (type) {
    case "features": {
      const items = Array.isArray(value.items) ? value.items.filter(isRecord).map((item) => ({
        ...item,
        title: text(item.title),
        description: text(item.description),
      })) : [];
      return { type, content: { ...content, items } };
    }
    case "hero":
    case "cta":
      return { type, content: { ...content, ctaLabel: text(value.ctaLabel), ctaUrl: text(value.ctaUrl) } };
  }
}

export function decodeSection(value: unknown): Section {
  if (!isSectionDto(value)) throw new Error("Expected a section.");
  return { ...value, content: parseContent(value) };
}

function sectionRequest(payload: SectionPayload) {
  const { type, sortOrder, content } = payload;
  const definition = SECTION_DEFINITIONS[isSectionType(type) ? type : "hero"];
  return {
    type,
    sortOrder,
    contentJson: payload.contentJson || JSON.stringify(content?.content ?? content ?? definition.defaultContent),
  };
}

function sectionsPath(siteId: string): `/${string}` {
  return `/sites/${encodeURIComponent(siteId)}/sections`;
}

export function getSections(siteId: string, signal?: AbortSignal): Promise<Section[]> {
  return apiJson(sectionsPath(siteId), (value) => decodeArray(value, decodeSection), { signal });
}

export function createSection(siteId: string, payload: SectionPayload, signal?: AbortSignal): Promise<Section> {
  return apiJson(sectionsPath(siteId), decodeSection, { method: "POST", json: sectionRequest(payload), signal });
}

export function updateSection(
  siteId: string,
  sectionId: string,
  payload: SectionPayload,
  signal?: AbortSignal,
): Promise<Section> {
  return apiJson(`${sectionsPath(siteId)}/${encodeURIComponent(sectionId)}`, decodeSection, {
    method: "PUT",
    json: sectionRequest(payload),
    signal,
  });
}

export function deleteSection(siteId: string, sectionId: string, signal?: AbortSignal): Promise<void> {
  return apiVoid(`${sectionsPath(siteId)}/${encodeURIComponent(sectionId)}`, { method: "DELETE", signal });
}

export function reorderSections(siteId: string, orderedIds: string[], signal?: AbortSignal): Promise<void> {
  const sortOrders = Object.fromEntries(orderedIds.map((id, index) => [id, index]));
  return apiVoid(`${sectionsPath(siteId)}/reorder`, { method: "PUT", json: { sortOrders }, signal });
}
