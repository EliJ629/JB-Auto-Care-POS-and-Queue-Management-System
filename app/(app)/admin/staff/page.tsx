import type { Metadata } from "next";
import Link from "next/link";
import { updateStaff } from "../actions";
import { AddStaffForm } from "../forms";
import { CommissionInput } from "../commission-input";
import { ConfirmForm } from "@/components/confirm-form";
import { StatusBadge } from "@/components/status-badge";
import { NameInput, PhoneInput } from "@/components/inputs";
import { Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Washers" };

export default async function StaffPage({ searchParams }: PageProps<"/admin/staff">) {
  const { saved, error } = await searchParams;
  const supabase = await createClient();
  const { data: staff } = await supabase.from("staff").select("id, full_name, phone, commission_rate, is_active").order("full_name");
  // Active washers first, inactive ones grouped at the bottom.
  const active = (staff ?? []).filter((w) => w.is_active);
  const inactive = (staff ?? []).filter((w) => !w.is_active);

  return (
    <div className="flex flex-col gap-5">
      <Link href="/settings" className="self-start text-sm font-semibold text-gray-700 hover:underline">
        ‹ Settings / Admin
      </Link>
      <PageHeader title="Washers and commission" subtitle="Washers don't sign in. They are assigned to jobs so their work can be counted." />
      {typeof saved === "string" ? <Notice tone="success">{saved}</Notice> : null}
      {typeof error === "string" ? <Notice tone="error">{error}</Notice> : null}

      <Card className="p-5">
        <h2 className="mb-3 font-bold">Add a washer</h2>
        <AddStaffForm />
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 font-bold">All washers</h2>
        <p className="mb-3 text-sm text-gray-600">
          {active.length} active, {inactive.length} inactive. Inactive washers stay in the records but can&apos;t be put on duty.
        </p>
        <div className="flex flex-col gap-2.5">
          {(staff ?? []).length === 0 ? <p className="text-sm text-gray-600">No washers yet.</p> : null}
          {active.map((s) => (
            <StaffRow key={s.id} s={s} />
          ))}
          {inactive.length ? <h3 className="mt-3 text-sm font-bold uppercase tracking-wide text-gray-500">Inactive ({inactive.length})</h3> : null}
          {inactive.map((s) => (
            <StaffRow key={s.id} s={s} />
          ))}
        </div>
      </Card>
    </div>
  );
}

type Staff = { id: string; full_name: string; phone: string | null; commission_rate: number | null; is_active: boolean };

function StaffRow({ s }: { s: Staff }) {
  return (
    <ConfirmForm
      action={updateStaff}
      confirmTitle="Save changes to this washer?"
      subjectLabel="Washer"
      subject={s.full_name}
      className={`grid grid-cols-1 items-end gap-2 rounded-xl border p-3 sm:grid-cols-[2fr_1.4fr_1fr_1fr_auto] ${s.is_active ? "border-gray-200 bg-white" : "border-dashed border-gray-300 bg-gray-50 opacity-80"}`}
    >
      <div className="flex items-center justify-between sm:col-span-5">
        <span className="font-bold">{s.full_name}</span>
        <StatusBadge active={s.is_active} />
      </div>
      <input type="hidden" name="id" value={s.id} />
      <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
        Name
        <NameInput name="fullName" data-label="Name" defaultValue={s.full_name} required className="h-10 rounded-lg border border-gray-300 px-2 text-sm font-semibold text-gray-900" />
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
        Mobile
        <PhoneInput name="phone" data-label="Mobile" defaultValue={s.phone ?? ""} className="h-10 rounded-lg border border-gray-300 px-2 text-sm text-gray-900" />
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
        Commission %
        <CommissionInput name="commissionRate" data-label="Commission %" defaultValue={s.commission_rate === null ? "" : String(Math.round(Number(s.commission_rate)))} className="h-10 rounded-lg border border-gray-300 px-2 text-sm text-gray-900" />
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
        Status
        <select name="isActive" data-label="Status" defaultValue={s.is_active ? "on" : "off"} className="h-10 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900">
          <option value="on">Active</option>
          <option value="off">Inactive</option>
        </select>
      </label>
      <SubmitButton variant="outline" className="h-10">
        Save
      </SubmitButton>
    </ConfirmForm>
  );
}
