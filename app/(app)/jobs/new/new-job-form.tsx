"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createJob, lookupPlate, type PlateMatch } from "./actions";
import { Card, Field, Notice, buttonClass, inputClass } from "@/components/ui";
import { dateLabel, peso, TIER_LABELS } from "@/lib/format";
import { servicesFor, type Catalog, type SizeTier } from "@/lib/pricing";
import { fieldErrors, newJobSchema } from "@/lib/validation";

interface Washer {
  id: string;
  name: string;
}

const KIND_LABELS: Record<string, string> = {
  wash: "Car wash",
  addon: "Add-ons",
  motorcycle: "Motorcycle",
  package: "Packages",
  detailing: "Detailing",
  flat: "Other services",
};

export function NewJobForm({ catalog, washers }: { catalog: Catalog; washers: Washer[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [plate, setPlate] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [vehicleTypeId, setVehicleTypeId] = useState(catalog.vehicleTypes[0]?.id ?? 0);
  const [tierOverride, setTierOverride] = useState<SizeTier | "">("");
  const [model, setModel] = useState("");
  const [staffId, setStaffId] = useState(washers[0]?.id ?? "");
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [customLines, setCustomLines] = useState<{ description: string; price: string }[]>([]);
  const [match, setMatch] = useState<PlateMatch | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const vehicleType = catalog.vehicleTypes.find((t) => t.id === vehicleTypeId);
  const tier: SizeTier | null = tierOverride || vehicleType?.size_tier || null;
  const offered = useMemo(() => servicesFor(catalog, vehicleTypeId, tier), [catalog, vehicleTypeId, tier]);

  const lines = offered
    .filter((o) => selected[o.service.id] !== undefined)
    .map((o) => ({ serviceId: o.service.id, price: Number(selected[o.service.id]) }));
  const total =
    lines.reduce((sum, l) => sum + (Number.isFinite(l.price) ? l.price : 0), 0) +
    customLines.reduce((sum, c) => sum + (Number(c.price) || 0), 0);

  function changeVehicle(id: number) {
    setVehicleTypeId(id);
    setTierOverride("");
    setSelected({}); // prices differ per vehicle, so start the picks over
  }

  function toggle(serviceId: number, price: number) {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[serviceId] !== undefined) delete next[serviceId];
      else next[serviceId] = String(price);
      return next;
    });
  }

  async function onPlateBlur() {
    if (plate.trim().length < 2) return;
    const found = await lookupPlate(plate);
    setMatch(found);
    if (found) {
      setCustomerName(found.customerName);
      setContactNumber(found.contactNumber ?? "");
      if (found.vehicleTypeId !== vehicleTypeId) changeVehicle(found.vehicleTypeId);
      setModel(found.model ?? "");
    }
  }

  function submit(action: "queue" | "start") {
    setMessage(null);
    const payload = {
      plate,
      customerName,
      contactNumber,
      vehicleTypeId,
      sizeTier: tierOverride || null,
      model,
      staffId,
      lines,
      customLines: customLines.map((c) => ({ description: c.description, price: c.price })),
      action,
    };

    // Same rules as the server, checked here first for quick feedback.
    const check = newJobSchema.safeParse(payload);
    if (!check.success) {
      setErrors(fieldErrors(check.error));
      setMessage("Check the highlighted fields.");
      return;
    }
    setErrors({});

    startTransition(async () => {
      const res = await createJob(payload);
      if (res.ok) {
        router.push("/home");
        router.refresh();
      } else {
        setErrors(res.errors ?? {});
        setMessage(res.message ?? "Check the highlighted fields.");
      }
    });
  }

  const grouped = Object.entries(
    offered.reduce<Record<string, typeof offered>>((acc, o) => {
      (acc[o.service.kind] ??= []).push(o);
      return acc;
    }, {}),
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit("queue");
      }}
      noValidate
      className="flex flex-wrap items-start gap-5"
    >
      <Card className="flex min-w-0 flex-[1_1_340px] flex-col gap-4 p-5">
        <h2 className="font-bold">Customer and vehicle</h2>
        <Field label="Plate number" htmlFor="plate" error={errors.plate}>
          <input
            id="plate"
            value={plate}
            onChange={(e) => setPlate(e.target.value.toUpperCase())}
            onBlur={onPlateBlur}
            maxLength={10}
            autoComplete="off"
            aria-invalid={Boolean(errors.plate)}
            className={`${inputClass} h-13 border-2 border-gray-900 text-xl font-extrabold tracking-wider`}
            placeholder="ABC 1234"
          />
        </Field>
        {match ? (
          <Notice tone="success">
            Returning customer: <b>{match.customerName}</b>. {match.visits} visit{match.visits === 1 ? "" : "s"}
            {match.lastVisit ? `, last on ${dateLabel(match.lastVisit)}` : ""}.
          </Notice>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Customer name" htmlFor="customerName" error={errors.customerName}>
            <input id="customerName" value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={80} aria-invalid={Boolean(errors.customerName)} className={inputClass} />
          </Field>
          <Field label="Contact number" htmlFor="contactNumber" error={errors.contactNumber} hint="Optional, 09XXXXXXXXX">
            <input id="contactNumber" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} inputMode="tel" maxLength={13} aria-invalid={Boolean(errors.contactNumber)} className={inputClass} />
          </Field>
          <Field label="Vehicle type" htmlFor="vehicleTypeId" error={errors.vehicleTypeId}>
            <select id="vehicleTypeId" value={vehicleTypeId} onChange={(e) => changeVehicle(Number(e.target.value))} className={inputClass}>
              {catalog.vehicleTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.examples ? ` (${t.examples})` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Vehicle model" htmlFor="model" error={errors.model} hint="Optional">
            <input id="model" value={model} onChange={(e) => setModel(e.target.value)} maxLength={60} className={inputClass} placeholder="Toyota Vios" />
          </Field>
          {vehicleType?.category === "car" ? (
            <Field label="Size tier for packages" htmlFor="tier" hint="Change only if the car falls between sizes">
              <select id="tier" value={tierOverride} onChange={(e) => setTierOverride(e.target.value as SizeTier | "")} className={inputClass}>
                <option value="">Default ({vehicleType.size_tier ? TIER_LABELS[vehicleType.size_tier] : "none"})</option>
                {Object.entries(TIER_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Field label="Assigned washer" htmlFor="staffId" error={errors.staffId}>
            <select id="staffId" value={staffId} onChange={(e) => setStaffId(e.target.value)} className={inputClass}>
              {washers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card className="flex min-w-0 flex-[1_1_340px] flex-col gap-4 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-bold">Services</h2>
          <span className="text-sm text-gray-600">{vehicleType?.name}{tier ? ` · ${TIER_LABELS[tier]}` : ""}</span>
        </div>
        {errors.lines ? <Notice tone="error">{errors.lines}</Notice> : null}

        {grouped.map(([kind, rows]) => (
          <fieldset key={kind} className="flex flex-col gap-2">
            <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-gray-600">{KIND_LABELS[kind] ?? kind}</legend>
            {rows.map(({ service, price }) => {
              const on = selected[service.id] !== undefined;
              return (
                <div key={service.id} className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${on ? "border-brand bg-red-50" : "border-gray-300"}`}>
                  <input
                    id={`svc-${service.id}`}
                    type="checkbox"
                    checked={on}
                    onChange={() => toggle(service.id, price)}
                    className="h-5 w-5 accent-[#c8102e]"
                  />
                  <label htmlFor={`svc-${service.id}`} className="flex-1 text-sm font-semibold">
                    {service.name}
                    {service.price_mode === "minimum" ? <span className="block text-xs font-normal text-gray-600">Minimum {peso(price)}</span> : null}
                  </label>
                  {on ? (
                    <input
                      aria-label={`Price for ${service.name}`}
                      type="number"
                      inputMode="decimal"
                      min={service.price_mode === "minimum" ? price : 0}
                      max={100000}
                      value={selected[service.id]}
                      onChange={(e) => setSelected((prev) => ({ ...prev, [service.id]: e.target.value }))}
                      className="h-9 w-24 rounded-lg border border-gray-300 px-2 text-right text-sm font-bold"
                    />
                  ) : (
                    <span className="text-sm font-semibold">{peso(price)}</span>
                  )}
                </div>
              );
            })}
          </fieldset>
        ))}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-gray-600">Custom services</legend>
          {customLines.map((line, index) => (
            <div key={index} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <input
                  aria-label="Custom service description"
                  value={line.description}
                  maxLength={80}
                  onChange={(e) => setCustomLines((prev) => prev.map((l, i) => (i === index ? { ...l, description: e.target.value } : l)))}
                  placeholder="Seat stain removal"
                  className={`${inputClass} h-10 flex-1`}
                />
                <input
                  aria-label="Custom service price"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={100000}
                  value={line.price}
                  onChange={(e) => setCustomLines((prev) => prev.map((l, i) => (i === index ? { ...l, price: e.target.value } : l)))}
                  placeholder="Price"
                  className="h-10 w-24 rounded-lg border border-gray-300 px-2 text-right text-sm font-bold"
                />
                <button type="button" aria-label="Remove custom service" onClick={() => setCustomLines((prev) => prev.filter((_, i) => i !== index))} className="h-10 w-10 rounded-lg border border-gray-300 text-lg">
                  ×
                </button>
              </div>
              {errors[`customLines.${index}.description`] || errors[`customLines.${index}.price`] ? (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {errors[`customLines.${index}.description`] ?? errors[`customLines.${index}.price`]}
                </p>
              ) : null}
            </div>
          ))}
          {customLines.length < 10 ? (
            <button type="button" onClick={() => setCustomLines((prev) => [...prev, { description: "", price: "" }])} className="self-start text-sm font-bold text-brand hover:underline">
              + Add custom service or price
            </button>
          ) : null}
        </fieldset>

        <div className="flex items-baseline justify-between border-t border-gray-200 pt-4">
          <span className="text-gray-600">Total, {lines.length + customLines.length} service{lines.length + customLines.length === 1 ? "" : "s"}</span>
          <span className="text-3xl font-extrabold">{peso(total)}</span>
        </div>
        {message ? <Notice tone="error">{message}</Notice> : null}
        <div className="flex gap-3">
          <button type="button" disabled={pending} onClick={() => submit("queue")} className={`${buttonClass("outline")} h-13 flex-1 border-2 border-gray-900 text-base`}>
            Queue
          </button>
          <button type="button" disabled={pending} onClick={() => submit("start")} className={`${buttonClass("primary")} h-13 flex-1 text-base`}>
            {pending ? "Saving..." : "Start now"}
          </button>
        </div>
      </Card>
    </form>
  );
}
