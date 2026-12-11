// JB Auto Care mark, drawn from the shop's tarpaulin: a car with its tires,
// teal and red swooshes, bubbles, and the red "JB".
// The same drawing is the browser tab icon (app/icon.svg).
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="JB Auto Care">
      <rect width="64" height="64" rx="14" fill="#111" />
      <circle cx="12" cy="9" r="2" fill="none" stroke="#7dd3fc" strokeWidth="1" />
      <circle cx="51" cy="8" r="1.6" fill="none" stroke="#7dd3fc" strokeWidth="1" />
      <circle cx="57" cy="14" r="1.1" fill="#fff" />
      <circle cx="7" cy="15" r="1.1" fill="#fff" />
      <path d="M5 21 Q30 4 58 17" fill="none" stroke="#14b8a6" strokeWidth="2" strokeLinecap="round" />
      <path d="M6 31 L6 27.5 Q8 25 14 24 L22 17.5 Q30 15 38 17 L46 22.5 Q55 23.5 58 26.5 L58 31 Z" fill="#e5f6ff" />
      <path d="M24 18.8 Q30 17 36 18.4 L42 22.6 L23 22.6 Z" fill="#111" />
      <path d="M3 35 Q32 41 61 31" fill="none" stroke="#e11d2e" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="17" cy="31" r="5.2" fill="#111" stroke="#e5f6ff" strokeWidth="1.4" />
      <circle cx="17" cy="31" r="2.2" fill="#9ca3af" />
      <circle cx="48" cy="31" r="5.2" fill="#111" stroke="#e5f6ff" strokeWidth="1.4" />
      <circle cx="48" cy="31" r="2.2" fill="#9ca3af" />
      <text
        x="32"
        y="59"
        textAnchor="middle"
        fontFamily="Arial Black, Arial, sans-serif"
        fontWeight="900"
        fontStyle="italic"
        fontSize="25"
        fill="#e11d2e"
        stroke="#fff"
        strokeWidth="2.2"
        paintOrder="stroke"
        letterSpacing="-1"
      >
        JB
      </text>
    </svg>
  );
}

// Mark plus the name, styled like the tarpaulin: "AUTO CARE" with "SERVICES" in red.
export function LogoFull({ dark = false, size = 44 }: { dark?: boolean; size?: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <div className="leading-none">
        <div className={`text-lg font-black italic tracking-tight ${dark ? "text-white" : "text-gray-900"}`}>AUTO CARE</div>
        <div className="mt-1 text-[11px] font-black tracking-[0.28em] text-[#e11d2e]">SERVICES</div>
      </div>
    </div>
  );
}
