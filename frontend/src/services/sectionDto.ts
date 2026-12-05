import { isDateTimeString, isRecord } from "../api/json";
import type { PublicSection, Section } from "../sections/sectionTypes";

interface SectionDto {
  id: string;
  sortOrder: number;
  type: string;
  contentJson: string;
}

function isSectionDto(value: unknown): value is SectionDto {
  return isRecord(value)
    && typeof value.id === "string" && value.id.length > 0
    && typeof value.type === "string"
    && typeof value.sortOrder === "number" && Number.isInteger(value.sortOrder)
    && typeof value.contentJson === "string";
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function parseContent(contentJson: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(contentJson);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

export function decodeSection(value: unknown): Section {
  if (!isRecord(value) || typeof value.siteId !== "string" || !value.siteId ||
      !isDateTimeString(value.createdAt) || !isDateTimeString(value.updatedAt)) throw new Error("Expected a section.");
  return { ...decodePublicSection(value), siteId: value.siteId, createdAt: value.createdAt, updatedAt: value.updatedAt };
}

export function decodePublicSection(value: unknown): PublicSection {
  if (!isSectionDto(value)) throw new Error("Expected a section.");

  const { type, contentJson, id, sortOrder } = value;
  const metadata = { id, sortOrder };
  if (type !== "hero" && type !== "features" && type !== "cta") {
    return { ...metadata, type: "unsupported", sourceType: type, content: null };
  }

  const parsed = parseContent(contentJson);
  if (!parsed) return { ...metadata, type, content: null };

  // Normalize known fields from older data while keeping extension fields on round trips.
  const { heading, subheading, items, ctaLabel, ctaUrl, backgroundImageUrl, ...extensions } = parsed;
  const common = { ...extensions, heading: text(heading), subheading: text(subheading) };

  if (type === "features") {
    const featureItems = Array.isArray(items) ? items.filter(isRecord).map((item) => {
      const { title, description, icon, ...extra } = item;
      return {
        ...extra,
        title: text(title),
        description: text(description),
        ...(typeof icon === "string" ? { icon } : {}),
      };
    }) : [];
    return { ...metadata, type, content: { ...common, items: featureItems } };
  }

  const linkContent = { ...common, ctaLabel: text(ctaLabel), ctaUrl: text(ctaUrl) };
  if (type === "cta") return { ...metadata, type, content: linkContent };
  return {
    ...metadata,
    type,
    content: {
      ...linkContent,
      ...(typeof backgroundImageUrl === "string" ? { backgroundImageUrl } : {}),
    },
  };
}
