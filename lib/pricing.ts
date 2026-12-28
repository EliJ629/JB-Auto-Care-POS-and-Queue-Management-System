// Price lookup shared by the new-job form (to show totals) and the server
// (which recalculates every price before saving, so the browser can't set them).

export type SizeTier = "small" | "medium" | "large" | "xl" | "van";

export interface VehicleType {
  id: number;
  name: string;
  category: "car" | "motorcycle";
  size_tier: SizeTier | null;
  examples: string | null;
}

export interface Service {
  id: number;
  name: string;
  kind: "wash" | "addon" | "package" | "detailing" | "flat" | "motorcycle";
  price_mode: "per_type" | "per_tier" | "flat" | "minimum";
  includes: string | null;
}

export interface ServicePrice {
  id: number;
  service_id: number;
  vehicle_type_id: number | null;
  size_tier: SizeTier | null;
  price: number;
}

export interface Catalog {
  vehicleTypes: VehicleType[];
  services: Service[];
  prices: ServicePrice[];
}

// The list price of a service for a vehicle, or null if it isn't offered.
export function listPrice(
  catalog: Catalog,
  serviceId: number,
  vehicleTypeId: number,
  tier: SizeTier | null,
): number | null {
  const service = catalog.services.find((s) => s.id === serviceId);
  if (!service) return null;

  const match = catalog.prices.find((p) => {
    if (p.service_id !== serviceId) return false;
    if (service.price_mode === "per_type") return p.vehicle_type_id === vehicleTypeId;
    if (service.price_mode === "per_tier") return tier !== null && p.size_tier === tier;
    return p.vehicle_type_id === null && p.size_tier === null;
  });
  return match ? Number(match.price) : null;
}

// Services that have a price for this vehicle, in display order.
export function servicesFor(catalog: Catalog, vehicleTypeId: number, tier: SizeTier | null) {
  const type = catalog.vehicleTypes.find((t) => t.id === vehicleTypeId);
  if (!type) return [];
  return catalog.services
    .filter((s) => (type.category === "motorcycle" ? s.kind === "motorcycle" : s.kind !== "motorcycle"))
    .map((s) => ({ service: s, price: listPrice(catalog, s.id, vehicleTypeId, tier) }))
    .filter((row): row is { service: Service; price: number } => row.price !== null);
}
