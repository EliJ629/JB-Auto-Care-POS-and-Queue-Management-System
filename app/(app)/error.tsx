"use client";

import { useEffect } from "react";
import { buttonClass } from "@/components/ui";

// Shown instead of an empty screen when a page can't load its data.
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-xl font-extrabold">This screen couldn&apos;t load</h1>
      <p className="text-sm text-gray-600">
        The data didn&apos;t come through. Check the internet connection and try again. If it keeps happening, tell the Admin
        {error.digest ? ` and mention code ${error.digest}` : ""}.
      </p>
      <button type="button" onClick={reset} className={buttonClass("dark")}>
        Try again
      </button>
    </div>
  );
}
