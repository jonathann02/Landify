import { apiJson, apiVoid } from "../api/client";
import { decodeArray, isDateTimeString, isRecord } from "../api/json";
import type { PublicSection, Section } from "../sections/sectionTypes";
import { decodePublicSection, decodeSection } from "./sectionDto";

export interface SiteSummary {
  id: string;
  userId: string;
  name: string;
  slug: string | null;
  isPublished: boolean;
  theme: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiteWithSections extends SiteSummary {
  sections: Section[];
}

export interface CreateSitePayload {
  name: string;
}

function isSiteSummary(value: unknown): value is SiteSummary {
  return isRecord(value)
    && typeof value.id === "string" && value.id.length > 0
    && typeof value.userId === "string" && value.userId.length > 0
    && typeof value.name === "string"
    && (value.slug === null || typeof value.slug === "string")
    && typeof value.isPublished === "boolean"
    && typeof value.theme === "string"
    && isDateTimeString(value.createdAt)
    && isDateTimeString(value.updatedAt);
}

function decodeSite(value: unknown): SiteSummary {
  if (!isSiteSummary(value)) throw new Error("Expected a site.");
  return value;
}

function decodeSiteWithSections(value: unknown): SiteWithSections {
  const site = decodeSite(value);
  const sections = "sections" in site ? site.sections : undefined;
  return { ...site, sections: sections == null ? [] : decodeArray(sections, decodeSection) };
}

export function getSites(signal?: AbortSignal): Promise<SiteSummary[]> {
  return apiJson("/sites", (value) => decodeArray(value, decodeSite), { signal: signal ?? null });
}

export function createSite(payload: CreateSitePayload, signal?: AbortSignal): Promise<SiteSummary> {
  return apiJson("/sites", decodeSite, { method: "POST", json: { name: payload.name }, signal: signal ?? null });
}

export function getSiteById(id: string, signal?: AbortSignal): Promise<SiteWithSections> {
  return apiJson(`/sites/${encodeURIComponent(id)}`, decodeSiteWithSections, { signal: signal ?? null });
}

export interface PublishedSite {
  name: string;
  sections: PublicSection[];
}

export function getPublicSiteBySlug(slug: string, signal?: AbortSignal): Promise<PublishedSite> {
  return apiJson(`/public/sites/${encodeURIComponent(slug)}`, (value) => {
    if (!isRecord(value) || typeof value.name !== "string") throw new Error("Expected a published site.");
    return { name: value.name, sections: decodeArray(value.sections, decodePublicSection).sort((a, b) => a.sortOrder - b.sortOrder) };
  }, { auth: false, signal: signal ?? null });
}

export function publishSite(id: string, signal?: AbortSignal): Promise<SiteWithSections> {
  return apiJson(`/sites/${encodeURIComponent(id)}/publish`, decodeSiteWithSections, { method: "POST", signal: signal ?? null });
}

export function deleteSite(id: string, signal?: AbortSignal): Promise<void> {
  return apiVoid(`/sites/${encodeURIComponent(id)}`, { method: "DELETE", signal: signal ?? null });
}
