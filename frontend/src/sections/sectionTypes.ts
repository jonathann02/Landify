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

export type Section = SectionMetadata & (
  | { [K in SectionType]: { type: K; content: ContentByType[K] | null } }[SectionType]
  | { type: "unsupported"; sourceType: string; content: null }
);

export const DEFAULT_SECTIONS: { [K in SectionType]: SectionContent<K> } = {
  hero: {
    type: "hero",
    content: {
      heading: "Welcome to Landify",
      subheading: "Build stunning landing pages in minutes.",
      ctaLabel: "Get Started",
      ctaUrl: "#",
      backgroundImageUrl: "",
    },
  },
  features: {
    type: "features",
    content: {
      heading: "Powerful Features",
      subheading: "Everything you need to create amazing landing pages.",
      items: [
        { title: "Modular sections", description: "Easily add, remove, and reorder sections to customize your landing page layout." },
        { title: "Responsive design", description: "All sections are fully responsive and look great on any device." },
        { title: "Easy publishing", description: "Publish your landing pages with a single click and share them instantly." },
      ],
    },
  },
  cta: {
    type: "cta",
    content: {
      heading: "Ready to get started?",
      subheading: "Sign up today and start building your first landing page.",
      ctaLabel: "Sign Up Now",
      ctaUrl: "#",
    },
  },
};
