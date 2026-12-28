// Philippine plate formats, by vehicle category (LTO standard):
//   Cars: ABC 1234 (2014 series onward) or ABC 123 (1981 series, still used).
//   Motorcycles: 123 ABC or A 123 BC (2018 series), AB 12345 (2014-2016),
//   AB 1234 or 1234 AB (1981 series).
//   Either: a 6-digit LTO temporary plate (e.g. 130123).
// The LTO has no public lookup service, so plates are checked against these
// formats and the vehicle type picked.

export type VehicleCategory = "car" | "motorcycle";

// "abc-1234" or "ABC1234" -> "ABC 1234": capitals, one space between each run
// of letters and digits. Plates are saved this way so lookups always match.
export function canonicalPlate(value: string): string {
  const compact = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (compact.match(/[A-Z]+|\d+/g) ?? []).join(" ");
}

const CAR = [/^[A-Z]{3} \d{4}$/, /^[A-Z]{3} \d{3}$/];
const MOTORCYCLE = [/^\d{3} [A-Z]{3}$/, /^[A-Z] \d{3} [A-Z]{2}$/, /^[A-Z]{2} \d{4,5}$/, /^\d{4} [A-Z]{2,3}$/];
const TEMPORARY = /^\d{6}$/;

const isCar = (p: string) => CAR.some((r) => r.test(p));
const isMotorcycle = (p: string) => MOTORCYCLE.some((r) => r.test(p));

export const PLATE_EXAMPLE: Record<VehicleCategory, string> = {
  car: "ABC 1234 (or the older ABC 123)",
  motorcycle: "123 ABC, A 123 BC or AB 12345",
};

// Returns null when the plate fits the vehicle category, or a message saying
// what is wrong.
export function plateProblem(value: string, category: VehicleCategory): string | null {
  const plate = canonicalPlate(value);
  if (!plate) return "Enter the plate number";
  if (TEMPORARY.test(plate)) return null;
  if (category === "car") {
    if (isCar(plate)) return null;
    if (isMotorcycle(plate)) return "This looks like a motorcycle plate, but the vehicle type is a car. Check the plate or the vehicle type.";
    return `A car plate looks like ${PLATE_EXAMPLE.car}.`;
  }
  if (isMotorcycle(plate)) return null;
  if (isCar(plate)) return "This looks like a car plate, but the vehicle type is a motorcycle. Check the plate or the vehicle type.";
  return `A motorcycle plate looks like ${PLATE_EXAMPLE.motorcycle}.`;
}

// Every way the same plate may have been saved by older versions of the app:
// "ABC 1234", "ABC1234", "ABC-1234" (and mixes, for three-part plates).
export function plateSpellings(value: string): string[] {
  const groups = canonicalPlate(value).split(" ").filter(Boolean);
  if (groups.length === 0) return [];
  let out = [groups[0]];
  for (const g of groups.slice(1)) out = out.flatMap((s) => [`${s} ${g}`, `${s}${g}`, `${s}-${g}`]);
  return [...new Set(out)];
}
