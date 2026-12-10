"use client";

import { useEffect, useRef, type ReactNode } from "react";

// A centered pop-up built on the browser's <dialog>, so Esc closes it and
// keyboard focus stays inside while it is open.
export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className={`m-auto max-h-[90dvh] ${wide ? "w-[min(92vw,560px)]" : "w-[min(92vw,440px)]"} overflow-y-auto rounded-2xl bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-black/50`}
    >
      {open ? (
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-extrabold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 -mt-1 h-9 w-9 rounded-lg text-xl text-gray-500 hover:bg-gray-100">
              ×
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
