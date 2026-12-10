import { AppNav } from "@/components/app-nav";
import { getCurrentUser } from "@/lib/auth";
import { timeLabel } from "@/lib/format";

// Shell for every signed-in screen. getCurrentUser() sends anyone who isn't
// signed in (or whose account is turned off) to the login page.
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  const shiftStart = user.shiftStartedAt ? `since ${timeLabel(user.shiftStartedAt)}` : "No open shift";

  return (
    <div className="flex min-h-screen">
      <AppNav fullName={user.fullName} role={user.role} shiftStart={shiftStart} />
      <main className="min-w-0 flex-1 px-3 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-3 sm:px-4 md:px-8 md:pb-8 md:pt-7">{children}</main>
    </div>
  );
}
