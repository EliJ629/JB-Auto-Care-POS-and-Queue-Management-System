import { requireAdmin } from "@/lib/auth";

// Every page under /admin is for the Admin only. Managers are sent to Home.
// Each admin action also checks the role again, and the database rules
// refuse admin changes from any other account.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return children;
}
