import type { Metadata } from "next";
import Link from "next/link";
import { updateStaff } from "../actions";
import { AddStaffForm } from "../forms";
import { CommissionInput } from "../commission-input";
import { ConfirmForm } from "@/components/confirm-form";
import { NameInput, PhoneInput } from "@/components/inputs";
import { Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Washers" };

export default async function StaffPage({ searchParams }: PageProps<"/admin/staff">) {
  const { saved, error } = await searchParams;
  const supabase = await createClient();
  const { data: staff } = await supabase.from("staff").select("id, full_name, phone, commission_rate, is_active").order("full_name");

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
        <h2 className="mb-3 font-bold">All washers</h2>
        <div className="flex flex-col gap-2.5">
          {(staff ?? []).length === 0 ? <p className="text-sm text-gray-600">No washers yet.</p> : null}
          {(staff ?? []).map((s) => (
            <ConfirmForm key={s.id} action={updateStaff} confirmTitle={`Save changes to ${s.full_name}?`} className="grid grid-cols-1 items-end gap-2 rounded-xl border border-gray-200 p-3 sm:grid-cols-[2fr_1.4fr_1fr_auto_auto]">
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
              <label className="flex h-10 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" name="isActive" data-label="Active" defaultChecked={s.is_active} className="h-5 w-5 accent-[#c8102e]" />
                Active
              </label>
              <SubmitButton variant="outline" className="h-10">Save</SubmitButton>
            </ConfirmForm>
          ))}
        </div>
      </Card>
    </div>
  );
}
