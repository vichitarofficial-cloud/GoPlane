import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/flights", label: "Flight details" },
  { href: "/admin/menu", label: "Food menu" },
  { href: "/admin/luggage", label: "Luggage" },
  { href: "/admin/bookings", label: "Bookings" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();

  return (
    <div className="pb-16 pt-2">
      <div className="bg-navy text-white px-8 py-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow eyebrow-light">Admin console</p>
          <p className="mt-1 font-bold">Signed in as {session.name}</p>
        </div>
        <nav className="flex flex-wrap items-center gap-2">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="px-3 py-2 text-sm font-bold border border-white/20 hover:bg-white hover:text-navy transition-colors"
            >
              {item.label}
            </Link>
          ))}
          <form method="post" action="/api/auth/logout">
            <button
              type="submit"
              className="px-3 py-2 text-sm font-bold bg-orange border border-orange hover:bg-orange-dark transition-colors"
            >
              Sign out
            </button>
          </form>
        </nav>
      </div>
      <div className="mt-8">{children}</div>
    </div>
  );
}
