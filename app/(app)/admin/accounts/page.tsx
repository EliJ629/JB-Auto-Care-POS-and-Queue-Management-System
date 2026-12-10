import type { Metadata } from "next";
import Link from "next/link";
import { setAccountStatus } from "../actions";
import { CreateAccountForm, ResetPasswordForm } from "../forms";
import { ConfirmForm } from "@/components/confirm-form";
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
        <h2 className="mb-3 font-bold">Accounts</h2>
        <div className="flex flex-col gap-3">
          {(profiles ?? []).map((p) => (
            <div key={p.id} className="flex flex-wrap items-end gap-4 rounded-xl border border-gray-200 p-3">
              <div className="min-w-[180px] flex-1">
                <div className="font-bold">
                  {p.full_name} {p.id === me.id ? <span className="text-xs font-semibold text-gray-600">(you)</span> : null}
                </div>
                <div className="text-sm text-gray-600">{emails.get(p.id) ?? ""}</div>
              </div>
              <ConfirmForm action={setAccountStatus} confirmTitle={`Save changes to ${p.full_name}?`} danger className="flex items-end gap-2">
                <input type="hidden" name="id" value={p.id} />
                <label className="flex flex-col gap-1 text-xs font-semibold text-gray-700">
                  Role
                  <select name="role" data-label="Role" defaultValue={p.role} className="h-9 rounded-lg border border-gray-300 px-2 text-sm text-gray-900">
                    <option value="manager">Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
                <label className="flex h-9 items-center gap-1.5 text-sm font-semibold">
                  <input type="checkbox" name="isActive" data-label="Active" defaultChecked={p.is_active} className="h-4 w-4 accent-[#c8102e]" />
                  Active
                </label>
                <SubmitButton variant="outline" className="h-9 px-3 text-xs" pendingLabel="...">
                  Save
                </SubmitButton>
              </ConfirmForm>
              {!setupError ? (
                <div className="min-w-[240px]">
                  <ResetPasswordForm userId={p.id} name={p.full_name} />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
