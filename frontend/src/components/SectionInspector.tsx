import { useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "../i18n/useTranslation";
import { getSectionLink } from "../sections/sectionLink";
import {
  SECTION_DEFINITIONS,
  sectionLabel,
  type SectionType,
  type HeroContent,
  type FeaturesContent,
  type CtaContent,
} from "../sections/sectionTypes";
import type { Section } from "../services/sectionService";

type DraftContent = HeroContent | FeaturesContent | CtaContent;

interface SectionInspectorProps {
  section: Section | null;
  onChange: (sectionId: string, content: DraftContent) => void;
  onSave: (sectionId: string, content: DraftContent) => void;
  onDelete: () => void;
  busy: boolean;
  isSaving: boolean;
  isDeleting: boolean;
}

export function SectionInspector({ section, onChange, onSave, onDelete, busy, isSaving, isDeleting }: SectionInspectorProps) {
  const { t } = useTranslation();
  const form = useRef<HTMLFormElement>(null);
  const ctaHintId = useId();
  const [submitted, setSubmitted] = useState(false);
  const type = section?.type as SectionType | undefined;
  const definition = type && sectionLabel(type) !== "section.unsupported" ? SECTION_DEFINITIONS[type] : null;
  const draft = section?.content?.content ?? definition?.defaultContent;

  if (!section || !type || !draft || !definition) {
    return <p className="text-white/80">{t(section ? "section.unsupported" : "inspector.selectSection")}</p>;
  }

  const linkContent = type !== "features" ? draft as HeroContent | CtaContent : null;
  const address = linkContent?.ctaUrl?.trim();
  const hasAddress = Boolean(address && address !== "#");
  const invalidUrl = hasAddress && !getSectionLink(address);
  const invalidLabel = hasAddress && !linkContent?.ctaLabel?.trim();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy || !section || !draft) return;
    setSubmitted(true);
    if (invalidUrl || invalidLabel) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    onSave(section.id, draft);
  }

  const update = (patch: Partial<DraftContent>) => onChange(section.id, { ...draft, ...patch });
  const featureItems = type === "features" ? (draft as FeaturesContent).items ?? [] : [];

  return (
    <form ref={form} onSubmit={handleSubmit} className="space-y-4">
      <p className="font-semibold">{t(sectionLabel(type))}</p>
      <p className="text-sm text-white/80">{t("editor.inspectorSubtitle")}</p>
      <Field label={t("inspector.heading")} value={draft.heading} onChange={(heading) => update({ heading })} />
      <Field multiline label={t("inspector.subheading")} value={draft.subheading} onChange={(subheading) => update({ subheading })} />

      {linkContent && (
        <fieldset className="space-y-3">
          <legend className="sr-only">{t("inspector.ctaTitle")}</legend>
          <p id={ctaHintId} className="text-sm text-white/80">{t("inspector.ctaHint")}</p>
          <Field
            label={t("inspector.ctaLabel")}
            value={linkContent.ctaLabel}
            describedBy={ctaHintId}
            error={submitted && invalidLabel ? t("inspector.ctaLabelError") : undefined}
            onChange={(ctaLabel) => update({ ctaLabel })}
          />
          <Field
            label={t("inspector.ctaUrl")}
            value={linkContent.ctaUrl}
            describedBy={ctaHintId}
            error={submitted && invalidUrl ? t("inspector.ctaUrlError") : undefined}
            onChange={(ctaUrl) => update({ ctaUrl })}
          />
        </fieldset>
      )}
      {featureItems.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">{t("inspector.featureItems")}</legend>
          {featureItems.slice(0, 3).map((item, index) => {
            const updateItem = (patch: Partial<FeaturesContent["items"][number]>) => {
              update({ items: featureItems.map((entry, itemIndex) => itemIndex === index ? { ...entry, ...patch } : entry) });
            };
            return (
              <div key={index} className="space-y-3 rounded-xl border border-white/30 p-3">
                <Field label={`${t("inspector.title")} ${index + 1}`} value={item.title} onChange={(title) => updateItem({ title })} />
                <Field multiline label={`${t("inspector.description")} ${index + 1}`} value={item.description} onChange={(description) => updateItem({ description })} />
              </div>
            );
          })}
        </fieldset>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" aria-disabled={busy} className="rounded-full bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600">
          {t(isSaving ? "editor.saving" : "editor.saveChanges")}
        </button>
        <button
          type="button"
          onClick={() => { if (!busy) onDelete(); }}
          aria-disabled={busy}
          className="rounded-full border border-red-300/70 px-4 py-2 text-sm font-semibold text-red-100 hover:bg-red-800/40"
        >
          {t(isDeleting ? "editor.deleting" : "editor.deleteSection")}
        </button>
      </div>
    </form>
  );
}

function Field({ label, value, onChange, multiline, error, describedBy }: {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  multiline?: boolean;
  error?: string;
  describedBy?: string;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const props = {
    id,
    value: value ?? "",
    className: "mt-1 w-full rounded-xl border bg-white/5 px-3 py-2 text-sm text-white",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [describedBy, error ? errorId : undefined].filter(Boolean).join(" ") || undefined,
  };
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {multiline
        ? <textarea {...props} rows={2} onChange={(event) => onChange(event.target.value)} />
        : <input {...props} onChange={(event) => onChange(event.target.value)} />}
      {error && <p id={errorId} role="alert" className="mt-1 text-sm text-red-200">{error}</p>}
    </div>
  );
}
