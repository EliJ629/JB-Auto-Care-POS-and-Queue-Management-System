import type { Metadata } from "next";
import Link from "next/link";
import { ServicesTab, SizesTab, type Price, type Svc, type VType } from "./tabs";
import { Notice, PageHeader } from "@/components/ui";
import { CATEGORIES, categoryForTab, type Category } from "@/lib/catalog-meta";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Packages and prices" };

export default async function PricesPage({ searchParams }: PageProps<"/admin/prices">) {
  const sp = await searchParams;
  const category = categoryForTab(typeof sp.tab === "string" ? sp.tab : undefined);
  const saved = typeof sp.saved === "string" ? sp.saved : null;
  const error = typeof sp.error === "string" ? sp.error : null;

  const supabase = await createClient();
  const [{ data: types }, { data: services }, { data: prices }] = await Promise.all([
    supabase.from("vehicle_types").select("id, name, category, size_tier, examples, is_active").order("sort_order"),
    supabase.from("services").select("id, name, kind, price_mode, includes, is_active").order("sort_order"),
    supabase.from("service_prices").select("id, service_id, vehicle_type_id, size_tier, price"),
  ]);
  const allTypes = (types ?? []) as VType[];
  const allServices = (services ?? []) as Svc[];
  const allPrices = ((prices ?? []) as Price[]).map((p) => ({ ...p, price: Number(p.price) }));
  const countFor = (c: Category) => (c.kind ? allServices.filter((s) => s.kind === c.kind).length : allTypes.length);

  return (
    <div className="flex flex-col gap-5">
      <Link href="/settings" className="self-start text-sm font-semibold text-gray-700 hover:underline">
        ‹ Settings / Admin
      </Link>
      <PageHeader title="Packages and prices" subtitle="All prices in PHP. Every change is saved to the audit log; past sales keep their price." />

      <nav aria-label="Price categories" className="flex gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((c) => (
          <Link
            key={c.tab}
            href={`/admin/prices?tab=${c.tab}`}
            aria-current={c.tab === category.tab ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${c.tab === category.tab ? "bg-ink text-white" : "bg-white shadow-[0_0_0_1px_#e5e7eb] hover:bg-gray-50"}`}
          >
            {c.label} <span className={c.tab === category.tab ? "text-gray-300" : "text-gray-500"}>({countFor(c)})</span>
          </Link>
        ))}
      </nav>
      <p className="-mt-2 text-sm text-gray-600">{category.help}</p>

      {saved ? <Notice tone="success">{saved}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      {category.tab === "sizes" ? (
        <SizesTab types={allTypes} />
      ) : (
        <ServicesTab category={category} services={allServices.filter((s) => s.kind === category.kind)} types={allTypes} prices={allPrices} />
      )}
    </div>
  );
}

