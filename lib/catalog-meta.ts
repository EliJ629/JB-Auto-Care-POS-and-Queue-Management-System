// The tabs of Settings > Packages and prices, and how each kind of service is
// priced. Shared by the admin page and its server actions.
import type { Service, SizeTier } from "@/lib/pricing";

export type PriceMode = Service["price_mode"];
export type Kind = Service["kind"];

export const SIZE_TIERS: { value: SizeTier; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
  { value: "xl", label: "Extra Large" },
  { value: "van", label: "Van" },
];

export const PRICE_MODE_LABELS: Record<PriceMode, string> = {
  per_type: "A price for each vehicle type",
  per_tier: "A price for each size",
  flat: "One price for every vehicle",
  minimum: "Starting price (minimum)",
};

export interface Category {
  tab: string;
  label: string;
  kind?: Kind;
  modes?: PriceMode[];
  help: string;
}

export const CATEGORIES: Category[] = [
  { tab: "sizes", label: "Sizes and vehicle types", help: "Each vehicle type belongs to a size. Packages and detailing are priced by size." },
  { tab: "wash", label: "Base wash", kind: "wash", modes: ["per_type"], help: "The main car wash, priced for each vehicle type." },
  { tab: "addon", label: "Add-ons", kind: "addon", modes: ["per_type"], help: "Extras such as Armor All, Underwash and Wax, priced for each vehicle type." },
  { tab: "motorcycle", label: "Motorcycle", kind: "motorcycle", modes: ["per_type"], help: "Motorcycle washes, priced for each motorcycle type." },
  { tab: "package", label: "Packages", kind: "package", modes: ["per_tier", "flat"], help: "Bundles, priced by size or as one price." },
  { tab: "detailing", label: "Detailing", kind: "detailing", modes: ["per_tier", "flat"], help: "Interior and exterior detailing, priced by size or as one price." },
  { tab: "flat", label: "Other services", kind: "flat", modes: ["flat", "minimum"], help: "Single services with one price, or a starting price that depends on the car." },
];

export const categoryForTab = (tab: string | undefined) => CATEGORIES.find((c) => c.tab === tab) ?? CATEGORIES[0];
export const categoryForKind = (kind: Kind) => CATEGORIES.find((c) => c.kind === kind)!;
