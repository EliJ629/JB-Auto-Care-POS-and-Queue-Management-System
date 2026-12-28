// Filters applied while typing, so a field only ever holds characters it can
// accept. The server still checks everything again with lib/validation.ts.

const collapse = (v: string) => v.replace(/\s{2,}/g, " ").replace(/^\s+/, "");

// ABC 1234: capitals, digits, one space or dash between groups.
export const cleanPlate = (v: string) =>
  collapse(v.toUpperCase().replace(/[^A-Z0-9 -]/g, "")).replace(/[ -]{2,}/g, " ").slice(0, 10);

// Names: letters (including ñ and accents), spaces, . , ' -
export const cleanName = (v: string) => collapse(v.replace(/[^\p{L} .,'-]/gu, "")).slice(0, 80);

// Mobile: 09XXXXXXXXX (11 digits) or +639XXXXXXXXX. A leading + is kept so
// +63 can be typed; the server turns +63 into 0.
export const cleanPhone = (v: string) => {
  const trimmed = v.trim();
  const digits = trimmed.replace(/\D/g, "");
  return trimmed.startsWith("+") ? `+${digits.slice(0, 12)}` : digits.slice(0, 11);
};

// Vehicle model: letters, digits, spaces and - . /
export const cleanModel = (v: string) => collapse(v.replace(/[^\p{L}\d .\/-]/gu, "")).slice(0, 60);

// Service descriptions and reasons: letters, digits, spaces, basic punctuation.
export const cleanText = (v: string, max = 80) => collapse(v.replace(/[^\p{L}\d .,'()&\/:-]/gu, "")).slice(0, max);

// Money: digits with at most one dot and 2 decimals, up to 100,000.
export const cleanMoney = (v: string) => {
  const digits = v.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = digits.split(".");
  const intPart = whole.replace(/^0+(?=\d)/, "").slice(0, 6);
  if (rest.length === 0) return intPart;
  return `${intPart || "0"}.${rest.join("").slice(0, 2)}`;
};

export const cleanEmail = (v: string) => v.replace(/\s/g, "").slice(0, 254);
