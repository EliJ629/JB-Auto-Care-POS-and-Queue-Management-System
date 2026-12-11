import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { LogoFull, LogoMark } from "@/components/logo";

export const metadata: Metadata = { title: "Sign in" };

const NOTICES: Record<string, string> = {
  inactive: "Your account is turned off. Ask the Admin.",
  closed: "Your shift is closed and you are signed out.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const notice = typeof error === "string" ? NOTICES[error] : undefined;

  return (
    <div className="flex min-h-dvh flex-col bg-white md:flex-row">
      {/* Phones: a slim brand bar so the whole form fits on one screen. */}
      <header className="flex h-16 shrink-0 items-center bg-ink px-5 md:hidden">
        <LogoFull dark />
      </header>

      {/* Tablets and computers: the full brand panel. */}
      <section className="hidden flex-[1_1_380px] flex-col justify-between gap-10 bg-ink px-14 py-16 text-white md:flex">
        <div className="flex items-center gap-4">
          <LogoMark size={84} />
          <div>
            <div className="text-3xl font-black italic">AUTO CARE</div>
            <div className="mt-1 text-sm font-black tracking-[0.35em] text-[#e11d2e]">SERVICES</div>
          </div>
        </div>
        <p className="max-w-md text-3xl font-bold leading-tight">Every car, every peso, recorded at the counter.</p>
        <p className="text-sm text-gray-400">Counter system</p>
      </section>

      <section className="flex flex-1 items-center justify-center px-5 py-5 md:flex-[999_1_480px] md:px-6 md:py-12">
        <LoginForm notice={notice} />
      </section>
    </div>
  );
}
