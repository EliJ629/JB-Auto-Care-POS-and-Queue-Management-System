// Filters applied while typing, so a field only ever holds characters it can
// accept. The server still checks everything again with lib/validation.ts.

const collapse = (v: string) => v.replace(/\s{2,}/g, " ").replace(/^\s+/, "");

// ABC 1234: capitals, digits, one space or dash between groups.
export const cleanPlate = (v: string) =>
  collapse(v.toUpperCase().replace(/[^A-Z0-9 -]/g, "").replace(/-/g, " ")).slice(0, 10);

// Names: letters (including ñ and accents), spaces, . , ' -
export const cleanName = (v: string) => collapse(v.replace(/[^\p{L} .,'-]/gu, "")).slice(0, 80);

// Mobile: 09XXXXXXXXX (11), +639XXXXXXXXX (13) or 639XXXXXXXXX (12).
// Typing stops at the right length for the way the number starts.
export const cleanPhone = (v: string) => {
  const trimmed = v.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return `+${digits.slice(0, 12)}`;
  if (digits.startsWith("63")) return digits.slice(0, 12);
  return digits.slice(0, 11);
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
