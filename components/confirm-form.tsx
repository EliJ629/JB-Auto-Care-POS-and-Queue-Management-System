"use client";

import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { buttonClass } from "@/components/ui";

interface Change {
  label: string;
  before: string;
  after: string;
}

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

// Only fields marked with data-label are listed in the confirmation.
function labelledFields(form: HTMLFormElement): Field[] {
  return Array.from(form.elements).filter(
    (el): el is Field =>
      (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) &&
      Boolean(el.dataset.label),
  );
}

function display(el: Field): string {
  if (el instanceof HTMLInputElement && el.type === "checkbox") return el.checked ? "Yes" : "No";
  if (el instanceof HTMLSelectElement) return el.selectedOptions[0]?.text ?? "";
  if (el.dataset.secret !== undefined) return el.value ? "(hidden)" : "";
  return el.value.trim();
}

// A form that asks "Are you sure?" and lists what will change before it saves.
// mode "edit" compares with the values shown when the form opened;
// mode "create" lists the values being added.
export function ConfirmForm({
  confirmTitle,
  confirmLabel = "Yes, save",
  subject,
  subjectFrom,
  subjectLabel,
  emptyText = "(empty)",
  mode = "edit",
  danger = false,
  children,
  ...formProps
}: ComponentProps<"form"> & {
  confirmTitle: string;
  confirmLabel?: string;
  // What is being changed, shown at the top of the pop-up, e.g. "Mark Cruz".
  subject?: string;
  // Or: the data-label of the field whose typed value names it (new entries).
  subjectFrom?: string;
  // What kind of thing it is, e.g. "Washer" or "Price".
  subjectLabel: string;
  // How an empty field is shown, e.g. "Not offered" for a cleared price.
  emptyText?: string;
  mode?: "edit" | "create";
  danger?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const baseline = useRef(new WeakMap<Field, string>());
  const approved = useRef(false);
  const [changes, setChanges] = useState<Change[] | null>(null);

  useEffect(() => {
    const form = formRef.current;
    if (form && mode === "edit") for (const el of labelledFields(form)) baseline.current.set(el, display(el));
  }, [mode]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (approved.current) {
      approved.current = false;
      return; // confirmed: let the form save
    }
    event.preventDefault();
    const list: Change[] = [];
    for (const el of labelledFields(event.currentTarget)) {
      const now = display(el);
      const before = mode === "edit" ? baseline.current.get(el) ?? "" : "";
      if (mode === "create" ? now !== "" : now !== before) {
        list.push({ label: el.dataset.label!, before, after: now });
      }
    }
    setChanges(list);
  }

  function confirm() {
    const form = formRef.current;
    if (form && mode === "edit") for (const el of labelledFields(form)) baseline.current.set(el, display(el));
    approved.current = true;
    setChanges(null);
    form?.requestSubmit();
  }

  return (
    <>
      <form ref={formRef} onSubmit={onSubmit} {...formProps}>
        {children}
      </form>
      <Modal open={changes !== null} onClose={() => setChanges(null)} title={changes?.length === 0 ? "Nothing changed" : confirmTitle}>
        {changes?.length === 0 ? (
          <>
            <p className="text-sm text-gray-600">There are no changes to save.</p>
            <button type="button" onClick={() => setChanges(null)} className={buttonClass("outline")}>
              OK
            </button>
          </>
        ) : (
          <>
            <div className={`rounded-xl px-4 py-3 ${danger ? "bg-red-50 text-red-900" : "bg-gray-900 text-white"}`}>
              <div className="text-xs font-semibold uppercase tracking-wide opacity-75">
                {mode === "create" ? `New ${subjectLabel.toLowerCase()}` : `${subjectLabel} being changed`}
              </div>
              <div className="text-lg font-extrabold">{subject ?? changes?.find((c) => c.label === subjectFrom)?.after ?? subjectLabel}</div>
            </div>
            <p className="text-sm text-gray-600">
              Are you sure? {mode === "create" ? "These details will be saved:" : `${changes?.length === 1 ? "This field changes" : `These ${changes?.length} fields change`}:`}
            </p>
            <ul className="flex flex-col divide-y divide-gray-100 rounded-xl border border-gray-200">
              {changes?.map((c) => (
                <li key={c.label} className="flex flex-col gap-1 px-3 py-2.5 text-sm">
                  <span className="font-bold text-gray-900">{c.label}</span>
                  {mode === "create" ? (
                    <span className="text-gray-800">{c.after}</span>
                  ) : (
                    <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                      <span className="text-xs font-semibold text-gray-500">Was</span>
                      <span className="text-gray-500 line-through">{c.before || emptyText}</span>
                      <span className="text-xs font-semibold text-gray-500">Now</span>
                      <span className="font-bold text-gray-900">{c.after || emptyText}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <button type="button" onClick={() => setChanges(null)} className={`${buttonClass("outline")} flex-1`}>
                Cancel
              </button>
              <button type="button" onClick={confirm} className={`${buttonClass(danger ? "primary" : "dark")} flex-1`}>
                {confirmLabel}
              </button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
