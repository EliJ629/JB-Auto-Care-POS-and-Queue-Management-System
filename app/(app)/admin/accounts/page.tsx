import type { Metadata } from "next";
import Link from "next/link";
import { setAccountStatus } from "../actions";
import { CreateAccountForm, ResetPasswordForm } from "../forms";
import { ConfirmForm } from "@/components/confirm-form";
import { StatusBadge } from "@/components/status-badge";
import { Card, Notice, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "User accounts" };

export default async function AccountsPage({ searchParams }: PageProps<"/admin/accounts">) {
  const me = await getCurrentUser();
  const { saved, error } = await searchParams;
  const supabase = await createClient();
  const { data: profiles } = await supabase.from("profiles").select("id, full_name, role, is_active").order("full_name");
  // Active accounts first, inactive ones grouped at the bottom.
  const activeAccounts = (profiles ?? []).filter((p) => p.is_active);
  const inactiveAccounts = (profiles ?? []).filter((p) => !p.is_active);

  // Emails live in Supabase Auth, which only the server-side secret key can read.
  let emails = new Map<string, string>();
  let setupError: string | null = null;
  try {
    const { data } = await createAdminClient().auth.admin.listUsers({ perPage: 200 });
    emails = new Map(data.users.map((u) => [u.id, u.email ?? ""]));
  } catch {
    setupError = "Add SUPABASE_SECRET_KEY to .env.local to create accounts and reset passwords here.";
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/settings" className="self-start text-sm font-semibold text-gray-700 hover:underline">
        ‹ Settings / Admin
      </Link>
      <PageHeader title="User accounts" subtitle="Managers and Admins who can sign in." />
      {typeof saved === "string" ? <Notice tone="success">{saved}</Notice> : null}
      {typeof error === "string" ? <Notice tone="error">{error}</Notice> : null}
      {setupError ? <Notice tone="warning">{setupError}</Notice> : null}

      {!setupError ? (
        <Card className="p-5">
          <h2 className="mb-3 font-bold">Create an account</h2>
          <CreateAccountForm />
        </Card>
      ) : null}

      <Card className="p-5">
        <h2 className="mb-1 font-bold">Accounts</h2>
        <p className="mb-3 text-sm text-gray-600">
          {activeAccounts.length} active, {inactiveAccounts.length} inactive. Inactive accounts can&apos;t sign in.
        </p>
        <div className="flex flex-col gap-3">
          {activeAccounts.map((p) => (
            <AccountRow key={p.id} p={p} email={emails.get(p.id) ?? ""} isMe={p.id === me.id} canReset={!setupError} />
          ))}
          {inactiveAccounts.length ? <h3 className="mt-3 text-sm font-bold uppercase tracking-wide text-gray-500">Inactive ({inactiveAccounts.length})</h3> : null}
          {inactiveAccounts.map((p) => (
            <AccountRow key={p.id} p={p} email={emails.get(p.id) ?? ""} isMe={p.id === me.id} canReset={!setupError} />
          ))}
        </div>
      </Card>
    </div>
  );
}

type Profile = { id: string; full_name: string; role: string; is_active: boolean };

function AccountRow({ p, email, isMe, canReset }: { p: Profile; email: string; isMe: boolean; canReset: boolean }) {
  return (
    <div className={`flex flex-col gap-3 rounded-xl border p-3 ${p.is_active ? "border-gray-200 bg-white" : "border-dashed border-gray-300 bg-gray-50 opacity-80"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-bold">
            {p.full_name} {isMe ? <span className="text-xs font-semibold text-gray-600">(you)</span> : null}
          </div>
          <div className="text-sm text-gray-600">{email}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-bold text-gray-700">{p.role === "admin" ? "Admin" : "Manager"}</span>
          <StatusBadge active={p.is_active} />
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <ConfirmForm
          action={setAccountStatus}
          confirmTitle="Save changes to this account?"
          danger
          subjectLabel="Account"
          subject={`${p.full_name}${email ? ` (${email})` : ""}`}
          className="flex items-end gap-2"
        >
          <input type="hidden" name="id" value={p.id} />
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
            Role
            <select name="role" data-label="Role" defaultValue={p.role} className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900">
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
            Status
            <select name="isActive" data-label="Status" defaultValue={p.is_active ? "on" : "off"} className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-900">
              <option value="on">Active</option>
              <option value="off">Inactive</option>
            </select>
          </label>
          <SubmitButton variant="outline" className="h-9 px-3 text-xs" pendingLabel="...">
            Save
          </SubmitButton>
        </ConfirmForm>
        {canReset ? (
          <div className="min-w-[240px]">
            <ResetPasswordForm userId={p.id} name={p.full_name} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
