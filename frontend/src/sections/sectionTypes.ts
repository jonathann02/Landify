import { translate, type Language, type TranslationKey } from "../i18n";

export const SECTION_TYPES = ["hero", "features", "cta"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

const sectionLabels = {
  hero: "section.hero",
  features: "section.features",
  cta: "section.cta",
} as const satisfies Record<SectionType, string>;

export function isSectionType(value: unknown): value is SectionType {
  return SECTION_TYPES.some((type) => type === value);
}

export function sectionLabel(type: string) {
  return isSectionType(type) ? sectionLabels[type] : "section.unsupported";
}

interface SectionText {
  heading: string;
  subheading: string;
}

interface LinkContent extends SectionText {
  ctaLabel: string;
  ctaUrl: string;
}

interface FeatureItem {
  title: string;
  description: string;
  icon?: string;
}

interface ContentByType {
  hero: LinkContent & { backgroundImageUrl?: string };
  features: SectionText & { items: FeatureItem[] };
  cta: LinkContent;
}

export type SectionContent<T extends SectionType = SectionType> = {
  [K in T]: { type: K; content: ContentByType[K] };
}[T];

export interface SectionMetadata {
  id: string;
  siteId: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type SectionContentState =
  | { [K in SectionType]: { type: K; content: ContentByType[K] | null } }[SectionType]
  | { type: "unsupported"; sourceType: string; content: null };

export type PublicSection = Pick<SectionMetadata, "id" | "sortOrder"> & SectionContentState;
export type Section = SectionMetadata & SectionContentState;

export function getDefaultSections(language: Language): { [K in SectionType]: SectionContent<K> } {
  const text = (key: TranslationKey) => translate(language, key);
  return {
    hero: {
      type: "hero",
      content: {
        heading: text("section.defaultHeroHeading"),
        subheading: text("section.defaultHeroSubheading"),
        ctaLabel: text("section.defaultHeroLink"),
        ctaUrl: "#",
        backgroundImageUrl: "",
      },
    },
    features: {
      type: "features",
      content: {
        heading: text("section.defaultFeaturesHeading"),
        subheading: text("section.defaultFeaturesSubheading"),
        items: [
          { title: text("section.defaultFeatureOne"), description: text("section.defaultFeatureOneDescription") },
          { title: text("section.defaultFeatureTwo"), description: text("section.defaultFeatureTwoDescription") },
          { title: text("section.defaultFeatureThree"), description: text("section.defaultFeatureThreeDescription") },
        ],
      },
    },
    cta: {
      type: "cta",
      content: {
        heading: text("section.defaultCtaHeading"),
        subheading: text("section.defaultCtaSubheading"),
        ctaLabel: text("section.defaultCtaLink"),
        ctaUrl: "#",
      },
    },
  };
}

export const DEFAULT_SECTIONS = getDefaultSections("en");
