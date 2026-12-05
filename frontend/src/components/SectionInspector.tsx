import { useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "../i18n/useTranslation";
import { getSectionLink } from "../sections/sectionLink";
import {
  getDefaultSections,
  sectionLabel,
  type Section,
  type SectionContent,
} from "../sections/sectionTypes";
import type { Language } from "../i18n";

interface SectionInspectorProps {
  section: Section | null;
  onChange: (sectionId: string, content: SectionContent) => void;
  onSave: (sectionId: string, content: SectionContent) => void;
  onDelete: () => void;
  busy: boolean;
  isSaving: boolean;
  isDeleting: boolean;
}

export function SectionInspector({ section, onChange, onSave, onDelete, busy, isSaving, isDeleting }: SectionInspectorProps) {
  const { t, language } = useTranslation();
  const form = useRef<HTMLFormElement>(null);
  const ctaHintId = useId();
  const [submitted, setSubmitted] = useState(false);
  const draft = section && getEditableContent(section, language);

  if (!section || !draft) {
    return <p className="text-white/80">{t(section ? "section.unsupported" : "inspector.selectSection")}</p>;
  }

  const linkDraft = draft.type === "features" ? null : draft;
  const address = linkDraft?.content.ctaUrl.trim();
  const hasAddress = Boolean(address && address !== "#");
  const invalidUrl = hasAddress && !getSectionLink(address);
  const invalidLabel = hasAddress && !linkDraft?.content.ctaLabel.trim();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !section || !draft) return;
    setSubmitted(true);
    if (invalidUrl || invalidLabel) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    onSave(section.id, draft);
  }

  function changeText(field: "heading" | "subheading", value: string) {
    if (!section || !draft) return;
    if (draft.type === "features") {
      onChange(section.id, { ...draft, content: { ...draft.content, [field]: value } });
    } else {
      onChange(section.id, { ...draft, content: { ...draft.content, [field]: value } });
    }
  }

  function changeLink(field: "ctaLabel" | "ctaUrl", value: string) {
    if (!section || !linkDraft) return;
    onChange(section.id, { ...linkDraft, content: { ...linkDraft.content, [field]: value } });
  }

  function changeFeature(index: number, field: "title" | "description", value: string) {
    if (!section || draft?.type !== "features") return;
    const items = draft.content.items.map((item, itemIndex) => itemIndex === index
      ? { ...item, [field]: value }
      : item);
    onChange(section.id, { ...draft, content: { ...draft.content, items } });
  }

  return (
    <form ref={form} onSubmit={handleSubmit} className="space-y-4">
      <p className="font-semibold">{t(sectionLabel(draft.type))}</p>
      <p className="text-sm text-white/80">{t("editor.inspectorSubtitle")}</p>
      <Field label={t("inspector.heading")} value={draft.content.heading} onChange={(value) => changeText("heading", value)} />
      <Field multiline label={t("inspector.subheading")} value={draft.content.subheading} onChange={(value) => changeText("subheading", value)} />

      {linkDraft && (
        <fieldset className="space-y-3">
          <legend className="sr-only">{t("inspector.ctaTitle")}</legend>
          <p id={ctaHintId} className="text-sm text-white/80">{t("inspector.ctaHint")}</p>
          <Field
            label={t("inspector.ctaLabel")}
            value={linkDraft.content.ctaLabel}
            describedBy={ctaHintId}
            error={submitted && invalidLabel ? t("inspector.ctaLabelError") : undefined}
            onChange={(value) => changeLink("ctaLabel", value)}
          />
          <Field
            label={t("inspector.ctaUrl")}
            value={linkDraft.content.ctaUrl}
            describedBy={ctaHintId}
            error={submitted && invalidUrl ? t("inspector.ctaUrlError") : undefined}
            onChange={(value) => changeLink("ctaUrl", value)}
          />
        </fieldset>
      )}
      {draft.type === "features" && draft.content.items.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">{t("inspector.featureItems")}</legend>
          {draft.content.items.slice(0, 3).map((item, index) => (
              <div key={index} className="space-y-3 rounded-xl border border-white/30 p-3">
                <Field label={`${t("inspector.title")} ${index + 1}`} value={item.title} onChange={(value) => changeFeature(index, "title", value)} />
                <Field multiline label={`${t("inspector.description")} ${index + 1}`} value={item.description} onChange={(value) => changeFeature(index, "description", value)} />
              </div>
          ))}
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

function getEditableContent(section: Section, language: Language): SectionContent | null {
  if (section.type === "unsupported") return null;
  if (!section.content) return getDefaultSections(language)[section.type];
  if (section.type === "features") return { type: section.type, content: section.content };
  return { type: section.type, content: section.content };
}

function Field({ label, value, onChange, multiline, error, describedBy }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  error?: string | undefined;
  describedBy?: string;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const props = {
    id,
    value,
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
