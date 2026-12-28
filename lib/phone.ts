// Philippine mobile numbers. Accepted as typed:
//   09XXXXXXXXX    exactly 11 digits
//   +639XXXXXXXXX  13 characters
//   639XXXXXXXXX   12 digits
// Saved as 09XXXXXXXXX so every number looks the same in the records.

export function phoneProblem(raw: string): string | null {
  const v = raw.replace(/[\s-]/g, "");
  if (v === "") return null;
  if (v.startsWith("+63")) return /^\+639\d{9}$/.test(v) ? null : "A number starting with +63 must be 13 characters, like +639171234567";
  if (v.startsWith("63")) return /^639\d{9}$/.test(v) ? null : "A number starting with 63 must be 12 digits, like 639171234567";
  if (v.startsWith("09")) return /^09\d{9}$/.test(v) ? null : "A number starting with 09 must be exactly 11 digits, like 09171234567";
  return "Start the number with 09, +63 or 63";
}

export function normalizePhone(raw: string): string {
  const v = raw.replace(/[\s-]/g, "");
  if (v.startsWith("+63")) return `0${v.slice(3)}`;
  if (v.startsWith("63")) return `0${v.slice(2)}`;
  return v;
}
