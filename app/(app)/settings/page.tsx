import type { Metadata } from "next";
import Link from "next/link";
import { CloseShiftForm, DutyForm, PasswordForm } from "./forms";
import { Badge, Card, PageHeader } from "@/components/ui";
import { logout } from "@/app/login/actions";
import { getCurrentUser } from "@/lib/auth";
import { manilaToday } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

const ADMIN_LINKS = [
  { href: "/admin/prices", label: "Packages and prices" },
  { href: "/admin/staff", label: "Washers and commission" },
  { href: "/admin/accounts", label: "User accounts and passwords" },
  { href: "/admin/audit", label: "Audit log" },
];

export default async function SettingsPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const [{ data: staff }, { data: duty }] = await Promise.all([
    supabase.from("staff").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("staff_duty").select("staff_id").eq("duty_date", manilaToday()),
  ]);

  let expected: number | null = null;
  if (user.shiftId) {
    const [{ data: shift }, { data: cash }] = await Promise.all([
      supabase.from("shifts").select("opening_float").eq("id", user.shiftId).single(),
      supabase.from("payments").select("amount").eq("shift_id", user.shiftId).eq("method", "cash").eq("status", "paid"),
    ]);
    expected = Number(shift?.opening_float ?? 0) + (cash ?? []).reduce((s, p) => s + Number(p.amount), 0);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Settings" subtitle={`${user.fullName} · ${user.role === "admin" ? "Admin" : "Manager"}`} />
      <div className="flex flex-wrap items-start gap-4">
        <Card className="flex min-w-0 flex-[1_1_320px] flex-col p-5">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-bold">Washers on duty today</h2>
            <span className="text-sm text-gray-600">{duty?.length ?? 0} of {staff?.length ?? 0}</span>
          </div>
          <p className="mb-2 text-sm text-gray-600">Only checked washers can be assigned to new jobs.</p>
          <DutyForm staff={staff ?? []} onDuty={(duty ?? []).map((d) => d.staff_id)} />
        </Card>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="font-bold">End of shift</h2>
            {user.shiftId ? (
              <CloseShiftForm expected={expected} />
            ) : (
              <form action={logout}>
                <button type="submit" className="h-11 w-full rounded-xl bg-brand text-sm font-bold text-white">Sign out</button>
              </form>
            )}
          </Card>
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="font-bold">My password</h2>
            <PasswordForm />
          </Card>
          {user.role === "admin" ? (
            <Card className="p-5">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-bold">Admin</h2>
                <Badge tone="gray">Admin only</Badge>
              </div>
              {ADMIN_LINKS.map((l) => (
                <Link key={l.href} href={l.href} className="flex h-12 items-center justify-between border-t border-gray-100 text-[15px] font-semibold hover:text-brand">
                  {l.label}
                  <span aria-hidden="true" className="text-gray-400">›</span>
                </Link>
              ))}
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
