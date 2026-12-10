// JB Auto Care mark: a red badge with a water drop and "JB".
// The same drawing is used for the browser tab icon (app/icon.svg).
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="JB Auto Care">
      <rect width="64" height="64" rx="14" fill="#c8102e" />
      <path d="M46 8c-4 6-7 9.5-7 13a7 7 0 0 0 14 0c0-3.5-3-7-7-13z" fill="#fff" opacity="0.9" />
      <text x="7" y="50" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontStyle="italic" fontSize="30" fill="#fff">
        JB
      </text>
    </svg>
  );
}

export function LogoFull({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={40} />
      <div className="leading-none">
        <div className={`text-lg font-extrabold ${dark ? "text-white" : "text-gray-900"}`}>AUTO CARE</div>
        <div className={`mt-1 text-[10px] font-semibold tracking-[0.3em] ${dark ? "text-gray-300" : "text-gray-500"}`}>SERVICES</div>
      </div>
    </div>
  );
}
