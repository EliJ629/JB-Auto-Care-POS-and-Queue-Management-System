"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createJob, lookupPlate, type PlateMatch } from "./actions";
import { cleanMoney, cleanModel, cleanName, cleanPhone, cleanPlate, cleanText } from "@/lib/sanitize";
import { LogoMark } from "@/components/logo";
import { Modal } from "@/components/modal";
import { Card, Field, Notice, buttonClass, inputClass } from "@/components/ui";
import { dateLabel, peso, TIER_LABELS } from "@/lib/format";
import { servicesFor, type Catalog, type SizeTier } from "@/lib/pricing";
import { fieldErrors, newJobSchema } from "@/lib/validation";
import { phoneProblem } from "@/lib/phone";
import { canonicalPlate, PLATE_EXAMPLE, plateProblem } from "@/lib/plates";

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

export function NewJobForm({ catalog, washers, busyIds }: { catalog: Catalog; washers: Washer[]; busyIds: string[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [plate, setPlate] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [vehicleTypeId, setVehicleTypeId] = useState(catalog.vehicleTypes[0]?.id ?? 0);
  const [tierOverride, setTierOverride] = useState<SizeTier | "">("");
  const [model, setModel] = useState("");
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [totalAmount, setTotalAmount] = useState("");
  const [totalEdited, setTotalEdited] = useState(false);
  const [review, setReview] = useState<"queue" | "start" | null>(null);
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [customLines, setCustomLines] = useState<{ description: string; price: string }[]>([]);
  const [match, setMatch] = useState<PlateMatch | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const vehicleType = catalog.vehicleTypes.find((t) => t.id === vehicleTypeId);
  const [plateTouched, setPlateTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const lookupSeq = useRef(0);
  // What the plate lookup is doing, shown under the plate box.
  const [lookup, setLookup] = useState<{ plate: string; state: "checking" | "found" | "new" | "error" } | null>(null);
  const tier: SizeTier | null = tierOverride || vehicleType?.size_tier || null;
  const offered = useMemo(() => servicesFor(catalog, vehicleTypeId, tier), [catalog, vehicleTypeId, tier]);

  const lines = offered
    .filter((o) => selected[o.service.id] !== undefined)
    .map((o) => ({ serviceId: o.service.id, price: Number(selected[o.service.id]) }));
  const servicesTotal =
    Math.round(
      (lines.reduce((sum, l) => sum + (Number.isFinite(l.price) ? l.price : 0), 0) +
        customLines.reduce((sum, c) => sum + (Number(c.price) || 0), 0)) *
        100,
    ) / 100;
  // The total follows the services until someone types a different amount.
  const totalValue = totalEdited ? totalAmount : servicesTotal > 0 ? String(servicesTotal) : "";
  const total = Number(totalValue) || 0;
  const adjustment = Math.round((total - servicesTotal) * 100) / 100;

  // Washers already working on a car. If any of them is picked, the car can
  // only go to the Queue.
  const busyPicked = washers.filter((w) => staffIds.includes(w.id) && busyIds.includes(w.id));
  const canStart = busyPicked.length === 0;
  // This car is already on the board: nothing can be saved for it.
  const plateOnBoard = match?.openJob ?? null;

  function toggleWasher(id: string) {
    setStaffIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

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

  // Looks the plate up. A returning car fills in the customer, contact,
  // vehicle type and model by itself.
  async function runLookup(value: string) {
    const seq = ++lookupSeq.current;
    setLookup({ plate: value, state: "checking" });
    let found: PlateMatch | null;
    try {
      found = await lookupPlate(value);
    } catch {
      if (seq === lookupSeq.current) setLookup({ plate: value, state: "error" });
      return; // lookup is a convenience; the server checks the plate again on save
    }
    if (seq !== lookupSeq.current) return; // a newer plate was typed meanwhile
    setLookup({ plate: value, state: found ? "found" : "new" });
    setMatch(found);
    if (found?.openJob) {
      setErrors((prev) => ({
        ...prev,
        plate: `This car is already ${found.openJob!.status === "ongoing" ? "On-going" : "in the Queue"} (job #${found.openJob!.jobNo}). Finish or cancel that job first.`,
      }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.plate;
      return next;
    });
    if (found) {
      setCustomerName(found.customerName);
      setContactNumber(found.contactNumber ?? "");
      if (found.vehicleTypeId !== vehicleTypeId) changeVehicle(found.vehicleTypeId);
      setModel(found.model ?? "");
    }
  }

  // Look up automatically once a full plate is typed (no need to tap away).
  useEffect(() => {
    const p = canonicalPlate(plate);
    if (p.length < 5 || !/\d/.test(p)) {
      lookupSeq.current++; // ignore any lookup still running for an older plate
      return;
    }
    const t = setTimeout(() => runLookup(p), 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plate]);

  function onPlateBlur() {
    setPlateTouched(true);
  }

  // Live checks shown under the fields.
  const plateFull = canonicalPlate(plate).length >= 5;
  const plateFormatIssue = vehicleType && (plateTouched || plateFull) && plate ? plateProblem(plate, vehicleType.category) : null;
  const phoneIssue = phoneTouched || contactNumber.length >= 11 ? phoneProblem(contactNumber) : null;


  function buildPayload(action: "queue" | "start") {
    return {
      plate,
      customerName,
      contactNumber,
      vehicleTypeId,
      sizeTier: tierOverride || null,
      model,
      staffIds,
      lines,
      customLines: customLines.map((c) => ({ description: c.description, price: c.price })),
      totalAmount: totalValue,
      action,
    };
  }

  // Step 1: check every field, then show the receipt to double-check.
  function submit(action: "queue" | "start") {
    setMessage(null);
    setPlateTouched(true);
    setPhoneTouched(true);
    const formatIssue = vehicleType ? plateProblem(plate, vehicleType.category) : null;
    if (formatIssue) {
      setErrors((prev) => ({ ...prev, plate: formatIssue }));
      setMessage("Check the plate number.");
      return;
    }
    if (plateOnBoard) {
      setMessage("This car is already on the job board.");
      return;
    }
    if (action === "start" && !canStart) {
      setErrors((prev) => ({ ...prev, staffIds: `${busyPicked.map((w) => w.name).join(", ")} ${busyPicked.length > 1 ? "are" : "is"} still busy on another car. Use Queue instead.` }));
      return;
    }
    // Same rules as the server, checked here first for quick feedback.
    const check = newJobSchema.safeParse(buildPayload(action));
    if (!check.success) {
      setErrors(fieldErrors(check.error));
      setMessage("Check the highlighted fields.");
      return;
    }
    setErrors({});
    setReview(action);
  }

  // Step 2: saved only after the receipt is confirmed.
  function confirmSave() {
    if (!review) return;
    const payload = buildPayload(review);
    startTransition(async () => {
      const res = await createJob(payload);
      if (res.ok) {
        router.push("/home");
        router.refresh();
      } else {
        setReview(null);
        setErrors(res.errors ?? {});
        setMessage(res.message ?? "Check the highlighted fields.");
      }
    });
  }

  const chosenWashers = washers.filter((w) => staffIds.includes(w.id));
  const pickedServices = offered.filter((o) => selected[o.service.id] !== undefined);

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
        <Field
          label="Plate number"
          htmlFor="plate"
          error={errors.plate ?? plateFormatIssue ?? undefined}
          hint={vehicleType ? `${vehicleType.category === "motorcycle" ? "Motorcycle" : "Car"} plate, like ${PLATE_EXAMPLE[vehicleType.category]}` : undefined}
        >
          <input
            id="plate"
            value={plate}
            onChange={(e) => {
              setPlate(cleanPlate(e.target.value));
              if (match) setMatch(null);
              if (errors.plate) {
                setErrors((prev) => {
                  const next = { ...prev };
                  delete next.plate;
                  return next;
                });
              }
            }}
            onBlur={onPlateBlur}
            maxLength={10}
            autoComplete="off"
            aria-invalid={Boolean(errors.plate || plateFormatIssue)}
            className={`${inputClass} h-13 border-2 border-gray-900 text-xl font-extrabold tracking-wider`}
            placeholder="ABC 1234"
          />
        </Field>
        {lookup && lookup.plate === canonicalPlate(plate) && !match?.openJob ? (
          <p aria-live="polite" className={`-mt-2 text-xs font-semibold ${lookup.state === "found" ? "text-green-700" : lookup.state === "error" ? "text-amber-700" : "text-gray-600"}`}>
            {lookup.state === "checking"
              ? "Checking this plate..."
              : lookup.state === "found"
                ? "Returning customer found. Their details are filled in."
                : lookup.state === "new"
                  ? "New plate. No records yet, so fill in the details."
                  : "Couldn't check the plate right now. You can still fill in the details."}
          </p>
        ) : null}
        {match && !match.openJob ? (
          <Notice tone="success">
            Returning customer: <b>{match.customerName}</b>. {match.visits} visit{match.visits === 1 ? "" : "s"}
            {match.lastVisit ? `, last on ${dateLabel(match.lastVisit)}` : ""}. Their details are filled in below; check them before saving.
          </Notice>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Customer name" htmlFor="customerName" error={errors.customerName}>
            <input id="customerName" value={customerName} onChange={(e) => setCustomerName(cleanName(e.target.value))} maxLength={80} autoComplete="off" aria-invalid={Boolean(errors.customerName)} className={inputClass} />
          </Field>
          <Field label="Contact number" htmlFor="contactNumber" error={errors.contactNumber ?? phoneIssue ?? undefined} hint="Optional. 09XXXXXXXXX, +639XXXXXXXXX or 639XXXXXXXXX">
            <input
              id="contactNumber"
              value={contactNumber}
              onChange={(e) => setContactNumber(cleanPhone(e.target.value))}
              onBlur={() => setPhoneTouched(true)}
              inputMode="tel"
              maxLength={13}
              placeholder="09XXXXXXXXX"
              aria-invalid={Boolean(errors.contactNumber || phoneIssue)}
              className={inputClass}
            />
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
            <input id="model" value={model} onChange={(e) => setModel(cleanModel(e.target.value))} maxLength={60} aria-invalid={Boolean(errors.model)} className={inputClass} placeholder="Toyota Vios" />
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
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold text-gray-700">Assigned washers (pick one or more)</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {washers.map((w) => {
              const on = staffIds.includes(w.id);
              const busy = busyIds.includes(w.id);
              return (
                <label key={w.id} className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-1.5 text-sm font-semibold ${on ? "border-brand bg-red-50" : "border-gray-300 bg-white"}`}>
                  <input type="checkbox" checked={on} onChange={() => toggleWasher(w.id)} className="h-5 w-5 shrink-0 accent-[#c8102e]" />
                  <span className="min-w-0">
                    {w.name}
                    {busy ? <span className="block text-[11px] font-bold text-amber-700">Busy on a car</span> : null}
                  </span>
                </label>
              );
            })}
          </div>
          {errors.staffIds ? (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {errors.staffIds}
            </p>
          ) : !canStart ? (
            <p className="text-xs font-semibold text-amber-800">
              {busyPicked.map((w) => w.name).join(", ")} {busyPicked.length > 1 ? "are" : "is"} still busy, so this car can only be queued.
            </p>
          ) : null}
        </fieldset>
      </Card>

      <Card className="flex min-w-0 flex-[1_1_340px] flex-col gap-4 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-bold">Services</h2>
          <span className="text-sm text-gray-600">{vehicleType?.name}{tier ? ` · ${TIER_LABELS[tier]}` : ""}</span>
        </div>
        {errors.lines || Object.keys(errors).some((k) => k.startsWith("lines.")) ? (
          <Notice tone="error">{errors.lines ?? Object.entries(errors).find(([k]) => k.startsWith("lines."))?.[1]}</Notice>
        ) : null}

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
                      type="text"
                      inputMode="decimal"
                      value={selected[service.id]}
                      onChange={(e) => setSelected((prev) => ({ ...prev, [service.id]: cleanMoney(e.target.value) }))}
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
                  onChange={(e) => setCustomLines((prev) => prev.map((l, i) => (i === index ? { ...l, description: cleanText(e.target.value) } : l)))}
                  placeholder="Seat stain removal"
                  className={`${inputClass} h-10 flex-1`}
                />
                <input
                  aria-label="Custom service price"
                  type="text"
                  inputMode="decimal"
                  value={line.price}
                  onChange={(e) => setCustomLines((prev) => prev.map((l, i) => (i === index ? { ...l, price: cleanMoney(e.target.value) } : l)))}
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

        <div className="flex flex-col gap-3 border-t border-gray-200 pt-4">
          <div className="flex items-baseline justify-between text-sm text-gray-600">
            <span>
              Services, {lines.length + customLines.length} item{lines.length + customLines.length === 1 ? "" : "s"}
            </span>
            <span className="font-semibold">{peso(servicesTotal)}</span>
          </div>
          <Field
            label="Total amount (PHP)"
            htmlFor="totalAmount"
            error={errors.totalAmount}
            hint={totalEdited ? undefined : "Follows the services. Type a different amount only for an agreed price."}
          >
            <input
              id="totalAmount"
              type="text"
              inputMode="decimal"
              value={totalValue}
              onChange={(e) => {
                setTotalEdited(true);
                setTotalAmount(cleanMoney(e.target.value));
              }}
              aria-invalid={Boolean(errors.totalAmount)}
              className={`${inputClass} h-13 text-right text-2xl font-extrabold`}
            />
          </Field>
          {totalEdited && adjustment !== 0 ? (
            <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <span>
                {adjustment < 0 ? "Discount" : "Added"} of <b>{peso(Math.abs(adjustment))}</b> from the services total
              </span>
              <button type="button" onClick={() => setTotalEdited(false)} className="font-bold underline">
                Use services total
              </button>
            </div>
          ) : null}
        </div>
        {message ? <Notice tone="error">{message}</Notice> : null}
        <div className="flex gap-3">
          <button type="button" disabled={pending || Boolean(plateOnBoard)} onClick={() => submit("queue")} className={`${buttonClass("outline")} h-13 flex-1 border-2 border-gray-900 text-base disabled:cursor-not-allowed disabled:opacity-40`}>
            Queue
          </button>
          <button
            type="button"
            disabled={pending || !canStart || Boolean(plateOnBoard)}
            title={!canStart ? "A picked washer is still busy. Use Queue." : undefined}
            onClick={() => submit("start")}
            className={`${buttonClass("primary")} h-13 flex-1 text-base disabled:cursor-not-allowed disabled:opacity-40`}
          >
            Start now
          </button>
        </div>
      </Card>

      <Modal open={review !== null} onClose={() => (pending ? undefined : setReview(null))} title="Check the details">
        <div className="rounded-xl border border-dashed border-gray-400 bg-gray-50 p-4 font-mono text-sm">
          <div className="flex flex-col items-center gap-1 border-b border-dashed border-gray-400 pb-3 text-center">
            <LogoMark size={36} />
            <div className="font-sans font-extrabold">JB AUTO CARE SERVICES</div>
            <div className="text-xs text-gray-600">
              {new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" })}
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-b border-dashed border-gray-400 py-3">
            <dt className="text-gray-600">Plate</dt>
            <dd className="text-right font-bold">{plate.trim().toUpperCase()}</dd>
            <dt className="text-gray-600">Customer</dt>
            <dd className="text-right">{customerName.trim()}</dd>
            {contactNumber.trim() ? (
              <>
                <dt className="text-gray-600">Contact</dt>
                <dd className="text-right">{contactNumber.trim()}</dd>
              </>
            ) : null}
            <dt className="text-gray-600">Vehicle</dt>
            <dd className="text-right">
              {[...new Set([model.trim(), vehicleType?.name, tier ? TIER_LABELS[tier] : null].filter(Boolean))].join(", ")}
            </dd>
            <dt className="text-gray-600">Washer{chosenWashers.length > 1 ? "s" : ""}</dt>
            <dd className="text-right">{chosenWashers.map((w) => w.name).join(", ")}</dd>
          </dl>
          <ul className="flex flex-col gap-1 border-b border-dashed border-gray-400 py-3">
            {pickedServices.map(({ service }) => (
              <li key={service.id} className="flex justify-between gap-3">
                <span>{service.name}</span>
                <span>{peso(Number(selected[service.id]))}</span>
              </li>
            ))}
            {customLines.map((c, i) => (
              <li key={`c-${i}`} className="flex justify-between gap-3">
                <span>{c.description.trim()} (custom)</span>
                <span>{peso(Number(c.price))}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1 pt-3">
            {adjustment !== 0 ? (
              <>
                <div className="flex justify-between text-gray-600">
                  <span>Services</span>
                  <span>{peso(servicesTotal)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>{adjustment < 0 ? "Discount" : "Adjustment"}</span>
                  <span>
                    {adjustment < 0 ? "-" : "+"}
                    {peso(Math.abs(adjustment))}
                  </span>
                </div>
              </>
            ) : null}
            <div className="flex justify-between text-lg font-extrabold">
              <span>TOTAL</span>
              <span>{peso(total)}</span>
            </div>
          </div>
        </div>
        <p className="text-sm text-gray-600">
          {review === "start" ? "The car goes straight to On-going." : "The car goes to the Queue."} Is everything correct?
        </p>
        <div className="flex gap-2">
          <button type="button" disabled={pending} onClick={() => setReview(null)} className={`${buttonClass("outline")} flex-1`}>
            Edit
          </button>
          <button type="button" disabled={pending} onClick={confirmSave} className={`${buttonClass(review === "start" ? "primary" : "dark")} flex-1`}>
            {pending ? "Saving..." : review === "start" ? "Confirm and start" : "Confirm and queue"}
          </button>
        </div>
      </Modal>
    </form>
  );
}
