import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Catalog } from "@/lib/pricing";

// Loads vehicle types, services and prices that are currently active.
export async function loadCatalog(supabase: SupabaseClient): Promise<Catalog> {
  const [types, services, prices] = await Promise.all([
    supabase
      .from("vehicle_types")
      .select("id, name, category, size_tier, examples")
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("services")
      .select("id, name, kind, price_mode, includes")
      .eq("is_active", true)
      .order("sort_order"),
    supabase.from("service_prices").select("id, service_id, vehicle_type_id, size_tier, price"),
  ]);

  if (types.error || services.error || prices.error) {
    throw new Error("Could not load the price list");
  }

  return {
    vehicleTypes: types.data ?? [],
    services: services.data ?? [],
    prices: (prices.data ?? []).map((p) => ({ ...p, price: Number(p.price) })),
  };
}
