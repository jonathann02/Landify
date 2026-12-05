export type SectionType = "hero" | "features" | "cta";

const sectionLabels = {
  hero: "section.hero",
  features: "section.features",
  cta: "section.cta",
} as const;

export function sectionLabel(type: string) {
  return Object.hasOwn(sectionLabels, type)
    ? sectionLabels[type as SectionType]
    : "section.unsupported";
}

interface BaseSectionContent {
  heading?: string;
  subheading?: string;
}

export interface HeroContent extends BaseSectionContent {
    heading: string; 
    subheading: string; 
    ctaLabel: string; 
    ctaUrl: string; 
    backgroundImageUrl?: string; 
}

export interface FeaturesContent extends BaseSectionContent {
    heading: string; 
    subheading: string; 
    items: Array<{
        title: string; 
        description: string; 
        icon?: string; 
    }>;
}
export interface CtaContent extends BaseSectionContent {
    heading: string;
    subheading: string;
    ctaLabel: string;
    ctaUrl: string;
    }

export type SectionContent = 

  | { type: "hero"; content: HeroContent }
  | { type: "features"; content: FeaturesContent }
  | { type: "cta"; content: CtaContent };

  type ContentByType= {
    hero: HeroContent;
    features: FeaturesContent;
    cta: CtaContent;

  }


  export const SECTION_DEFINITIONS: Record<
    SectionType,
    {
        label: string; 
        defaultContent: ContentByType[SectionType];
    }
    > = {
    hero: {
        label: "Hero", 
        defaultContent: {
            heading: "Welcome to Landify", 
            subheading: "Build stunning landing pages in minutes.",
            ctaLabel: "Get Started",
            ctaUrl: "#",
            backgroundImageUrl: "",
        },
    },

    features: {
        label: "Features",
        defaultContent: {
            heading: "Powerful Features",
            subheading: "Everything you need to create amazing landing pages.",
            items: [
                { title: "Modular sections", description: "Easily add, remove, and reorder sections to customize your landing page layout."},
                { title: "Responsive design", description: "All sections are fully responsive and look great on any device."},
                { title: "Easy publishing", description: "Publish your landing pages with a single click and share them instantly."},
            ],
        },
    },

    cta: {
        label: "Call to Action",
        defaultContent: {
            heading: "Ready to get started?",
            subheading: "Sign up today and start building your first landing page.",
            ctaLabel: "Sign Up Now",
            ctaUrl: "#",
        },
    },
        }; 

    export const SECTION_TYPES: SectionType[] = Object.keys(SECTION_DEFINITIONS) as SectionType[];
