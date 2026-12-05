import { apiJson, apiVoid } from "../api/client";
import { decodeArray } from "../api/json";
import { decodeSection } from "./sectionDto";
import { getDefaultSections, type Section, type SectionContent, type SectionType } from "../sections/sectionTypes";
import type { Language } from "../i18n";

function sectionsPath(siteId: string): `/${string}` {
  return `/sites/${encodeURIComponent(siteId)}/sections`;
}

function decodeWrittenSection(value: unknown, type: SectionType, id?: string): Section {
  const section = decodeSection(value);
  if (section.type !== type || !section.content || (id !== undefined && section.id !== id)) {
    throw new Error("The written section did not match the request.");
  }
  return section;
}

export function getSections(siteId: string, signal?: AbortSignal): Promise<Section[]> {
  return apiJson(sectionsPath(siteId), (value) => decodeArray(value, decodeSection), { signal: signal ?? null });
}

export function createSection(
  siteId: string,
  { type, sortOrder, language = "en" }: { type: SectionType; sortOrder: number; language?: Language | undefined },
  signal?: AbortSignal,
): Promise<Section> {
  const section = getDefaultSections(language)[type];
  return apiJson(sectionsPath(siteId), (value) => decodeWrittenSection(value, type), {
    method: "POST",
    json: { type, sortOrder, contentJson: JSON.stringify(section.content) },
    signal: signal ?? null,
  });
}

export function updateSection(
  siteId: string,
  sectionId: string,
  { type, content, sortOrder, expectedUpdatedAt }: SectionContent & { sortOrder: number; expectedUpdatedAt?: string | undefined },
  signal?: AbortSignal,
): Promise<Section> {
  return apiJson(`${sectionsPath(siteId)}/${encodeURIComponent(sectionId)}`, (value) => decodeWrittenSection(value, type, sectionId), {
    method: "PUT",
    json: { type, sortOrder, contentJson: JSON.stringify(content), ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}) },
    signal: signal ?? null,
  });
}

export function deleteSection(siteId: string, sectionId: string, signal?: AbortSignal): Promise<void> {
  return apiVoid(`${sectionsPath(siteId)}/${encodeURIComponent(sectionId)}`, { method: "DELETE", signal: signal ?? null });
}

export function reorderSections(siteId: string, orderedIds: string[], signal?: AbortSignal, expectedSortOrders?: Record<string, number>): Promise<void> {
  const sortOrders = Object.fromEntries(orderedIds.map((id, index) => [id, index]));
  return apiVoid(`${sectionsPath(siteId)}/reorder`, {
    method: "PUT", json: { sortOrders, ...(expectedSortOrders ? { expectedSortOrders } : {}) }, signal: signal ?? null,
  });
}
