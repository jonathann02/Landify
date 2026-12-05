import { isDateTimeString, isRecord } from "../api/json";
import type { Section, SectionMetadata } from "../sections/sectionTypes";

interface SectionDto extends SectionMetadata {
  type: string;
  contentJson: string;
}

function isSectionDto(value: unknown): value is SectionDto {
  return isRecord(value)
    && typeof value.id === "string" && value.id.length > 0
    && typeof value.siteId === "string" && value.siteId.length > 0
    && typeof value.type === "string"
    && typeof value.sortOrder === "number" && Number.isInteger(value.sortOrder)
    && typeof value.contentJson === "string"
    && isDateTimeString(value.createdAt)
    && isDateTimeString(value.updatedAt);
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
  if (!isSectionDto(value)) throw new Error("Expected a section.");

  const { type, contentJson, ...metadata } = value;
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
