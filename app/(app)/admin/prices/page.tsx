import type { Metadata } from "next";
import Link from "next/link";
import { updatePrice, updateVehicleTier } from "../actions";
import { ConfirmForm } from "@/components/confirm-form";
import { Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { loadCatalog } from "@/lib/catalog";
import { TIER_LABELS } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Packages and prices" };

export default async function PricesPage({ searchParams }: PageProps<"/admin/prices">) {
  const { saved, error } = await searchParams;
  const supabase = await createClient();
  const catalog = await loadCatalog(supabase);

  const rows = catalog.services.map((service) => ({
    service,
    prices: catalog.prices
      .filter((p) => p.service_id === service.id)
      .map((p) => ({
        ...p,
        appliesTo: p.vehicle_type_id
          ? catalog.vehicleTypes.find((t) => t.id === p.vehicle_type_id)?.name ?? "Unknown"
          : p.size_tier
            ? `${TIER_LABELS[p.size_tier]} tier`
            : "All vehicles",
      })),
  }));

  return (
    <div className="flex flex-col gap-5">
      <Link href="/settings" className="self-start text-sm font-semibold text-gray-700 hover:underline">
        ‹ Settings / Admin
      </Link>
      <PageHeader title="Packages and prices" subtitle="All prices in PHP. Every change is saved to the audit log; past sales keep their price." />
      {typeof saved === "string" ? <Notice tone="success">{saved}</Notice> : null}
      {typeof error === "string" ? <Notice tone="error">{error}</Notice> : null}

      <Card className="overflow-x-auto p-5">
        <h2 className="mb-1 font-bold">Size tier of each vehicle type</h2>
        <p className="mb-3 text-sm text-gray-600">Packages and detailing are priced by tier. The manager can still switch tiers on a job.</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
          {catalog.vehicleTypes
            .filter((t) => t.category === "car")
            .map((t) => (
              <ConfirmForm key={t.id} action={updateVehicleTier} confirmTitle={`Change the size tier of ${t.name}?`} className="flex items-center gap-2 rounded-xl border border-gray-200 p-2.5">
                <input type="hidden" name="vehicleTypeId" value={t.id} />
                <label htmlFor={`tier-${t.id}`} className="flex-1 text-sm font-semibold">
                  {t.name}
                  <span className="block text-xs font-normal text-gray-600">{t.examples}</span>
                </label>
                <select id={`tier-${t.id}`} name="tier" data-label={`${t.name} size tier`} defaultValue={t.size_tier ?? ""} className="h-9 rounded-lg border border-gray-300 px-2 text-sm">
                  <option value="">None</option>
                  {Object.entries(TIER_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
                <SubmitButton variant="outline" className="h-9 px-3 text-xs" pendingLabel="...">
                  Save
                </SubmitButton>
              </ConfirmForm>
            ))}
        </div>
      </Card>

      {rows.map(({ service, prices }) => (
        <Card key={service.id} className="p-5">
          <h2 className="font-bold">{service.name}</h2>
          {service.includes ? <p className="text-sm text-gray-600">{service.includes}</p> : null}
          <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2.5">
            {prices.map((p) => (
              <ConfirmForm key={p.id} action={updatePrice} confirmTitle="Change this price?" className="flex items-center gap-2 rounded-xl border border-gray-200 p-2.5">
                <input type="hidden" name="priceId" value={p.id} />
                <label htmlFor={`price-${p.id}`} className="flex-1 text-sm font-semibold">
                  {p.appliesTo}
                  {service.price_mode === "minimum" ? <span className="block text-xs font-normal text-gray-600">minimum</span> : null}
                </label>
                <input
                  id={`price-${p.id}`}
                  name="price"
                  data-label={`${service.name}, ${p.appliesTo} (PHP)`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100000}
                  step="0.01"
                  defaultValue={p.price}
                  required
                  className="h-9 w-24 rounded-lg border border-gray-300 px-2 text-right text-sm font-bold"
                />
                <SubmitButton variant="outline" className="h-9 px-3 text-xs" pendingLabel="...">
                  Save
                </SubmitButton>
              </ConfirmForm>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
