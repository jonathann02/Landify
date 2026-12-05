import { useEffect, useId, useRef } from "react";
import { useTranslation } from "../../i18n/useTranslation";

export function ConfirmDialog({ open, title, description, onClose }: {
  open: boolean;
  title: string;
  description: string;
  onClose: (confirmed: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const { t } = useTranslation();

  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) {
      dialog.current.returnValue = "";
      dialog.current.showModal();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={(event) => onClose(event.currentTarget.returnValue === "confirm")}
      className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-white/30 bg-slate-950 p-6 text-white backdrop:bg-black/80"
    >
      <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
      <p id={descriptionId} className="my-4 break-words text-white/80">{description}</p>
      <form method="dialog" className="flex flex-wrap justify-end gap-3">
        <button value="cancel" className="rounded-full border border-white/50 px-4 py-2">{t("common.cancel")}</button>
        <button value="confirm" className="rounded-full bg-red-800 px-4 py-2 text-white hover:bg-red-700">{title}</button>
      </form>
    </dialog>
  );
}
