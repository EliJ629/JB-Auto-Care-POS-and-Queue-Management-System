"use client";

import { useRef, useState, type InputHTMLAttributes } from "react";

// Password field with an eye button that shows or hides what was typed.
// The button sits above anything a password manager adds to the field, and
// pressing it keeps the typing cursor in the field.
export function PasswordInput({ className = "", ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function toggle() {
    setVisible((v) => !v);
    // Keep the cursor where it was after the field switches type.
    const el = inputRef.current;
    if (el && document.activeElement === el) {
      const pos = el.selectionStart;
      requestAnimationFrame(() => {
        el.focus();
        if (pos !== null) el.setSelectionRange(pos, pos);
      });
    }
  }

  return (
    <div className="relative isolate">
      <input {...props} ref={inputRef} type={visible ? "text" : "password"} className={`${className} pr-12`} />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggle}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        aria-controls={props.id}
        title={visible ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 z-10 flex w-12 cursor-pointer items-center justify-center rounded-r-xl text-gray-500 hover:text-gray-900 focus-visible:text-gray-900"
      >
        {visible ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
            <path d="M3 3l18 18" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
