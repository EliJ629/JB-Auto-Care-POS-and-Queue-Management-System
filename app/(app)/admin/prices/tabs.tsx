import { saveService, saveServicePrices, saveVehicleType } from "../catalog-actions";
import { ConfirmForm } from "@/components/confirm-form";
import { MoneyInput } from "@/components/inputs";
import { StatusBadge } from "@/components/status-badge";
import { SubmitButton } from "@/components/submit-button";
import { Card, Notice, inputClass } from "@/components/ui";
import { PRICE_MODE_LABELS, SIZE_TIERS, type Category } from "@/lib/catalog-meta";

export interface VType {
  id: number;
  name: string;
  category: "car" | "motorcycle";
  size_tier: string | null;
  examples: string | null;
  is_active: boolean;
}
export interface Svc {
  id: number;
  name: string;
  kind: string;
  price_mode: "per_type" | "per_tier" | "flat" | "minimum";
  includes: string | null;
  is_active: boolean;
}
export interface Price {
  id: number;
  service_id: number;
  vehicle_type_id: number | null;
  size_tier: string | null;
  price: number;
}

const small = "h-10 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900";

// ---------- Sizes and vehicle types ----------

export function SizesTab({ types }: { types: VType[] }) {
  const groups = [
    ...SIZE_TIERS.map((t) => ({ key: t.value, label: `${t.label} size`, list: types.filter((v) => v.category === "car" && v.size_tier === t.value) })),
    { key: "motorcycle", label: "Motorcycles", list: types.filter((v) => v.category === "motorcycle") },
  ];
  const noSize = types.filter((v) => v.category === "car" && !v.size_tier);

  return (
    <>
      <Card className="p-5">
        <h2 className="mb-1 font-bold">Add a vehicle type</h2>
        <p className="mb-3 text-sm text-gray-600">Pick the size it belongs to. Packages and detailing use that size&apos;s price.</p>
        <ConfirmForm action={saveVehicleType} mode="create" confirmTitle="Add this vehicle type?" confirmLabel="Yes, add" subjectLabel="Vehicle type" subjectFrom="Name" className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1.4fr_1fr_1fr_1.6fr_auto]">
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
            Name
            <input name="name" data-label="Name" required maxLength={40} placeholder="Medium 3" className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
            Car or motorcycle
            <select name="category" data-label="Car or motorcycle" defaultValue="car" className={inputClass}>
              <option value="car">Car</option>
              <option value="motorcycle">Motorcycle</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
            Size (cars)
            <select name="sizeTier" data-label="Size" defaultValue="small" className={inputClass}>
              {SIZE_TIERS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
              <option value="">None (motorcycles)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
            Examples (optional)
            <input name="examples" data-label="Examples" maxLength={80} placeholder="Vios, City, Almera" className={inputClass} />
          </label>
          <SubmitButton variant="dark">Add type</SubmitButton>
        </ConfirmForm>
      </Card>

      {noSize.length ? (
        <Notice tone="warning">These car types have no size yet, so packages and detailing can&apos;t be priced for them: {noSize.map((v) => v.name).join(", ")}.</Notice>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {[...groups, ...(noSize.length ? [{ key: "none", label: "No size", list: noSize }] : [])].map((g) => {
          const ordered = [...g.list.filter((v) => v.is_active), ...g.list.filter((v) => !v.is_active)];
          return (
            <Card key={g.key} className="flex flex-col gap-2.5 p-5">
              <div className="flex items-baseline justify-between">
                <h2 className="font-bold">{g.label}</h2>
                <span className="text-sm text-gray-600">
                  {g.list.length} type{g.list.length === 1 ? "" : "s"}
                </span>
              </div>
              {ordered.length === 0 ? <p className="text-sm text-gray-600">No vehicle types in this size yet.</p> : null}
              {ordered.map((v) => (
                <VehicleTypeRow key={v.id} v={v} />
              ))}
            </Card>
          );
        })}
      </div>
    </>
  );
}

function VehicleTypeRow({ v }: { v: VType }) {
  return (
    <ConfirmForm
      action={saveVehicleType}
      confirmTitle="Save this vehicle type?"
      subjectLabel="Vehicle type"
      subject={v.name}
      className={`flex flex-col gap-2 rounded-xl border p-3 ${v.is_active ? "border-gray-200" : "border-dashed border-gray-300 bg-gray-50 opacity-80"}`}
    >
      <input type="hidden" name="id" value={v.id} />
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{v.name}</span>
        <StatusBadge active={v.is_active} />
      </div>
      <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1.2fr_1.5fr_1fr_1fr_1fr_auto]">
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
          Name
          <input name="name" data-label="Name" defaultValue={v.name} required maxLength={40} className={small} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
          Examples
          <input name="examples" data-label="Examples" defaultValue={v.examples ?? ""} maxLength={80} className={small} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
          Type
          <select name="category" data-label="Car or motorcycle" defaultValue={v.category} className={small}>
            <option value="car">Car</option>
            <option value="motorcycle">Motorcycle</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
          Size
          <select name="sizeTier" data-label="Size" defaultValue={v.size_tier ?? ""} className={small}>
            {SIZE_TIERS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
            <option value="">None</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
          Status
          <select name="isActive" data-label="Status" defaultValue={v.is_active ? "on" : "off"} className={small}>
            <option value="on">Active</option>
            <option value="off">Inactive</option>
          </select>
        </label>
        <SubmitButton variant="outline" className="h-10 px-3 text-xs" pendingLabel="...">
          Save
        </SubmitButton>
      </div>
    </ConfirmForm>
  );
}

// ---------- A category of services ----------

export function ServicesTab({ category, services, types, prices }: { category: Category; services: Svc[]; types: VType[]; prices: Price[] }) {
  const ordered = [...services.filter((s) => s.is_active), ...services.filter((s) => !s.is_active)];
  const firstInactive = ordered.findIndex((s) => !s.is_active);

  return (
    <>
      <Card className="p-5">
        <h2 className="mb-1 font-bold">Add to {category.label}</h2>
        <p className="mb-3 text-sm text-gray-600">After adding, enter its prices in the box that appears below.</p>
        <ConfirmForm action={saveService} mode="create" confirmTitle="Add this service?" confirmLabel="Yes, add" subjectLabel={category.label} subjectFrom="Name" className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1.2fr_1.8fr_1.3fr_auto]">
          <input type="hidden" name="tab" value={category.tab} />
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
            Name
            <input name="name" data-label="Name" required maxLength={60} placeholder={category.kind === "addon" ? "Tire shine" : "New service"} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
            What&apos;s included (optional)
            <input name="includes" data-label="What's included" maxLength={160} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
            How it&apos;s priced
            <select name="priceMode" data-label="How it's priced" defaultValue={category.modes?.[0]} disabled={(category.modes?.length ?? 0) < 2} className={inputClass}>
              {category.modes?.map((m) => (
                <option key={m} value={m}>
                  {PRICE_MODE_LABELS[m]}
                </option>
              ))}
            </select>
            {(category.modes?.length ?? 0) < 2 && category.modes ? <input type="hidden" name="priceMode" value={category.modes[0]} /> : null}
          </label>
          <SubmitButton variant="dark">Add</SubmitButton>
        </ConfirmForm>
      </Card>

      {ordered.length === 0 ? <p className="text-sm text-gray-600">Nothing in {category.label} yet.</p> : null}
      {ordered.map((s, i) => (
        <div key={s.id} className="contents">
          {i === firstInactive ? <h3 className="mt-2 text-sm font-bold uppercase tracking-wide text-gray-500">Inactive ({ordered.length - firstInactive})</h3> : null}
          <ServiceCard s={s} tab={category.tab} types={types} prices={prices.filter((p) => p.service_id === s.id)} />
        </div>
      ))}
    </>
  );
}

function ServiceCard({ s, tab, types, prices }: { s: Svc; tab: string; types: VType[]; prices: Price[] }) {
  // The price boxes depend on how the service is priced.
  let boxes: { key: string; label: string; hint?: string; value: number | null; inactive?: boolean }[] = [];
  if (s.price_mode === "per_type") {
    const wanted = s.kind === "motorcycle" ? "motorcycle" : "car";
    boxes = types
      .filter((v) => v.category === wanted && (v.is_active || prices.some((p) => p.vehicle_type_id === v.id)))
      .map((v) => ({
        key: `type-${v.id}`,
        label: v.name,
        hint: v.examples ?? undefined,
        value: prices.find((p) => p.vehicle_type_id === v.id)?.price ?? null,
        inactive: !v.is_active,
      }));
  } else if (s.price_mode === "per_tier") {
    boxes = SIZE_TIERS.map((t) => ({
      key: `tier-${t.value}`,
      label: t.label,
      hint: types.filter((v) => v.category === "car" && v.size_tier === t.value && v.is_active).map((v) => v.name).join(", ") || "No vehicle types in this size",
      value: prices.find((p) => p.size_tier === t.value)?.price ?? null,
    }));
  } else {
    boxes = [{ key: "single", label: s.price_mode === "minimum" ? "Starting price" : "Price", value: prices[0]?.price ?? null }];
  }
  const missing = boxes.filter((b) => b.value === null && !b.inactive).length;

  return (
    <section id={`service-${s.id}`} aria-label={s.name} className={`flex scroll-mt-24 flex-col gap-4 rounded-2xl bg-white p-5 shadow-[0_0_0_1px_#e5e7eb] ${s.is_active ? "" : "border border-dashed border-gray-300 bg-gray-50 opacity-85"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{s.name}</h2>
          <p className="text-xs text-gray-600">{PRICE_MODE_LABELS[s.price_mode]}</p>
        </div>
        <StatusBadge active={s.is_active} />
      </div>

      <ConfirmForm action={saveService} confirmTitle="Save this service?" subjectLabel="Service" subject={s.name} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1.2fr_2fr_1fr_auto]">
        <input type="hidden" name="id" value={s.id} />
        <input type="hidden" name="tab" value={tab} />
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
          Name
          <input name="name" data-label="Name" defaultValue={s.name} required maxLength={60} className={small} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
          What&apos;s included
          <input name="includes" data-label="What's included" defaultValue={s.includes ?? ""} maxLength={160} className={small} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
          Status
          <select name="isActive" data-label="Status" defaultValue={s.is_active ? "on" : "off"} className={small}>
            <option value="on">Active</option>
            <option value="off">Inactive</option>
          </select>
        </label>
        <SubmitButton variant="outline" className="h-10 px-3 text-xs" pendingLabel="...">
          Save details
        </SubmitButton>
      </ConfirmForm>

      <ConfirmForm action={saveServicePrices} confirmTitle="Save these prices?" subjectLabel="Prices" subject={s.name} emptyText="Not offered" className="flex flex-col gap-3 rounded-xl bg-gray-50 p-3">
        <input type="hidden" name="serviceId" value={s.id} />
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold">Prices (PHP)</h3>
          <span className="text-xs text-gray-600">
            {missing ? `${missing} empty: not offered for ${missing === 1 ? "that one" : "those"}` : "Leave a box empty if it isn't offered"}
          </span>
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
          {boxes.map((b) => (
            <label key={b.key} className={`flex flex-col gap-1 rounded-lg border bg-white p-2 text-xs font-semibold text-gray-700 ${b.value === null ? "border-dashed border-amber-400" : "border-gray-200"}`}>
              <span className="truncate" title={b.hint}>
                {b.label}
                {b.inactive ? <span className="font-normal text-gray-500"> (inactive)</span> : null}
              </span>
              {b.hint ? <span className="truncate font-normal text-gray-500" title={b.hint}>{b.hint}</span> : null}
              <MoneyInput
                name={`price:${b.key}`}
                data-label={`${b.label} (PHP)`}
                defaultValue={b.value === null ? "" : String(b.value)}
                placeholder="Not offered"
                className="h-9 rounded-md border border-gray-300 px-2 text-right text-sm font-bold text-gray-900"
              />
            </label>
          ))}
        </div>
        <SubmitButton variant="dark" className="self-end px-5">
          Save prices
        </SubmitButton>
      </ConfirmForm>
    </section>
  );
}
