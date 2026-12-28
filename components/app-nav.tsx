"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoFull } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";

const ICONS: Record<string, React.ReactNode> = {
  Home: <path d="M3 11l9-8 9 8M5 10v10h14V10" />,
  Customers: (
    <>
      <circle cx="9" cy="8" r="4" />
      <path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-6" />
    </>
  ),
  Sales: <path d="M5 20V11M12 20V4M19 20v-6M2 20h20" />,
  Histories: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  Settings: (
    <>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
};

const LINKS = [
  { href: "/home", label: "Home" },
  { href: "/customers", label: "Customers" },
  { href: "/sales", label: "Sales" },
  { href: "/histories", label: "Histories" },
  { href: "/settings", label: "Settings" },
];

function Icon({ name }: { name: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

function isActive(pathname: string, href: string) {
  if (href === "/home") return pathname === "/home" || pathname.startsWith("/jobs");
  if (href === "/settings") return pathname.startsWith("/settings") || pathname.startsWith("/admin");
  return pathname.startsWith(href);
}

// Left sidebar on tablets and computers; bottom tab bar on phones.
export function AppNav({ fullName, role, shiftStart }: { fullName: string; role: string; shiftStart: string }) {
  const pathname = usePathname();

  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-7 overflow-y-auto bg-ink px-3.5 py-6 text-white md:flex">
        <div className="px-2.5">
          <LogoFull dark />
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold ${
                  active ? "bg-brand text-white" : "text-gray-300 hover:bg-white/10"
                }`}
              >
                <Icon name={link.label} />
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-2">
          <div className="rounded-xl bg-[#262626] px-3.5 py-3 text-sm text-gray-300">
            {role === "admin" ? "Admin on duty" : "On duty"}
            <div className="mt-0.5 font-bold text-white">{fullName}</div>
            <div>{shiftStart}</div>
          </div>
          <LogoutButton variant="sidebar" />
        </div>
      </aside>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex h-[calc(4rem+env(safe-area-inset-bottom))] border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {LINKS.map((link) => {
          const active = isActive(pathname, link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                active ? "text-brand" : "text-gray-500"
              }`}
            >
              <Icon name={link.label} />
              {link.label}
            </Link>
          );
        })}
        <LogoutButton variant="tab" />
      </nav>
    </>
  );
}
