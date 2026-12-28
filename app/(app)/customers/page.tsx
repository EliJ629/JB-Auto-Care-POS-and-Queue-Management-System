import type { Metadata } from "next";
import { Suspense } from "react";
import { LiveSearch } from "@/components/live-search";
import { Badge, Card, PageHeader } from "@/components/ui";
import { canonicalPlate } from "@/lib/plates";
import { getCurrentUser } from "@/lib/auth";
import { dateLabel } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Customers" };

interface CustomerRow {
  id: string;
  full_name: string;
  contact_number: string | null;
  vehicles: { plate_number: string; model: string | null; vehicle_type: { name: string } | null }[];
}

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  await getCurrentUser();
  const { q } = await searchParams;
  // Keep only safe characters, so the search text can't change the query.
  const search = (typeof q === "string" ? q : "").replace(/[^\p{L}\d\s-]/gu, "").trim().slice(0, 40);
  // Phone numbers are saved as 09XXXXXXXXX; "+63917..." or "63917..." finds them too.
  const phoneSearch = search.replace(/^\+?63/, "0").replace(/\s/g, "");

  const supabase = await createClient();
  const select = "id, full_name, contact_number, vehicles(plate_number, model, vehicle_type:vehicle_types(name))";
  let customers: CustomerRow[] = [];

  if (search) {
    const like = `%${search}%`;
    const [byCustomer, byPlate] = await Promise.all([
      supabase.from("customers").select(select).or(`full_name.ilike.${like},contact_number.ilike.%${phoneSearch}%`).limit(50),
      // "abc1234" also finds "ABC 1234", the way plates are saved.
      supabase
        .from("vehicles")
        .select("customer_id")
        .or(`plate_number.ilike.${like},plate_number.ilike.%${canonicalPlate(search) || search}%`)
        .limit(50),
    ]);
    const ids = new Set((byPlate.data ?? []).map((v) => v.customer_id));
    const extra = ids.size
      ? await supabase.from("customers").select(select).in("id", [...ids])
      : { data: [] };
    const merged = new Map<string, CustomerRow>();
    for (const c of [...((byCustomer.data as unknown as CustomerRow[]) ?? []), ...((extra.data as unknown as CustomerRow[]) ?? [])]) {
      merged.set(c.id, c);
    }
    customers = [...merged.values()];
  } else {
    const { data } = await supabase.from("customers").select(select).order("created_at", { ascending: false }).limit(50);
    customers = (data as unknown as CustomerRow[]) ?? [];
  }

  const { count: total } = await supabase.from("customers").select("id", { count: "exact", head: true });

  // Visit counts and last visit for the customers shown.
  const ids = customers.map((c) => c.id);
  const { data: visits } = ids.length
    ? await supabase.from("jobs").select("customer_id, done_at").eq("status", "done").in("customer_id", ids)
    : { data: [] };
  const stats = new Map<string, { count: number; last: string | null }>();
  for (const v of visits ?? []) {
    const s = stats.get(v.customer_id) ?? { count: 0, last: null };
    s.count += 1;
    if (!s.last || (v.done_at && v.done_at > s.last)) s.last = v.done_at;
    stats.set(v.customer_id, s);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Customers" subtitle={`${total ?? 0} customers`} />
      <Suspense>
        <LiveSearch placeholder="Type a plate, name or phone" label="Search by plate, name or phone" />
      </Suspense>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left text-xs text-gray-600">
              <th scope="col" className="px-5 py-3 font-semibold">Customer</th>
              <th scope="col" className="px-3 py-3 font-semibold">Plate</th>
              <th scope="col" className="px-3 py-3 font-semibold">Vehicle</th>
              <th scope="col" className="px-3 py-3 font-semibold">Contact</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">Visits</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Last visit</th>
            </tr>
          </thead>
          <tbody>
            {customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-gray-600">
                  {search ? `No customers match "${search}".` : "No customers yet. They're added when you create a job."}
                </td>
              </tr>
            ) : (
              customers.map((c) => {
                const s = stats.get(c.id) ?? { count: 0, last: null };
                return (
                  <tr key={c.id} className="border-b border-gray-100 last:border-0">
                    <th scope="row" className="px-5 py-3.5 text-left font-bold">
                      {c.full_name} {s.count >= 5 ? <Badge tone="green">Regular</Badge> : null}
                    </th>
                    <td className="px-3 py-3.5 font-bold tracking-wide">{c.vehicles.map((v) => v.plate_number).join(", ")}</td>
                    <td className="px-3 py-3.5">
                      {c.vehicles.map((v) => [v.model, v.vehicle_type?.name].filter(Boolean).join(" · ")).join(", ")}
                    </td>
                    <td className="px-3 py-3.5 text-gray-600">{c.contact_number ?? ""}</td>
                    <td className="px-3 py-3.5 text-right font-bold">{s.count}</td>
                    <td className="px-5 py-3.5 text-right text-gray-600">{s.last ? dateLabel(s.last) : ""}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
