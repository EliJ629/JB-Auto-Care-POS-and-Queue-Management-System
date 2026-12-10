import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const NOTICES: Record<string, string> = {
  inactive: "Your account is turned off. Ask the Admin.",
  closed: "Your shift is closed and you are signed out.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const notice = typeof error === "string" ? NOTICES[error] : undefined;

  return (
    <div className="flex min-h-screen flex-wrap bg-white">
      <section className="flex flex-[1_1_380px] flex-col justify-between gap-10 bg-ink px-8 py-12 text-white md:px-14 md:py-16">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-extrabold italic tracking-tight text-[#f23b4f] md:text-6xl">JB</span>
            <span className="text-2xl font-extrabold md:text-3xl">AUTO CARE</span>
          </div>
          <div className="mt-1 text-xs font-semibold tracking-[0.4em] text-gray-300">SERVICES</div>
        </div>
        <p className="hidden max-w-md text-3xl font-bold leading-tight md:block">
          Every car, every peso, recorded at the counter.
        </p>
        <p className="hidden text-sm text-gray-400 md:block">Counter system</p>
      </section>
      <section className="flex flex-[999_1_480px] items-center justify-center px-6 py-12">
        <LoginForm notice={notice} />
      </section>
    </div>
  );
}
