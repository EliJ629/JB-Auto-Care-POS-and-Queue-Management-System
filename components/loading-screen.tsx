import { LogoMark } from "@/components/logo";

// Shown while a page is loading.
export function LoadingScreen({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-4 ${fullScreen ? "min-h-dvh bg-ink text-white" : "min-h-[60dvh] text-gray-600"}`}
    >
      <LogoMark size={fullScreen ? 88 : 64} className="animate-pulse" />
      {fullScreen ? (
        <div className="text-center leading-none">
          <div className="text-xl font-black italic">AUTO CARE</div>
          <div className="mt-1.5 text-[11px] font-black tracking-[0.3em] text-[#e11d2e]">SERVICES</div>
        </div>
      ) : null}
      <div className="flex gap-1.5" aria-hidden="true">
        <span className="h-2 w-2 animate-bounce rounded-full bg-brand [animation-delay:-0.3s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-brand [animation-delay:-0.15s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-brand" />
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
