import Link from "next/link";
import { getAdminSession } from "@/lib/auth";

export async function SiteHeader() {
  const session = await getAdminSession();

  return (
    <header className="w-full max-w-6xl mx-auto px-6 pt-8 pb-6 flex items-center justify-between">
      <Link href="/" className="flex items-baseline gap-2 group">
        <span className="text-2xl font-extrabold tracking-tight text-navy">
          <span aria-hidden="true" className="mr-1">
            ✦
          </span>
          GoPlane
        </span>
        <span className="font-mono text-[0.7rem] tracking-[0.2em] text-orange font-medium">FMS</span>
      </Link>

      <nav className="flex items-center gap-6 text-base font-bold text-navy">
        <Link href="/flights" className="hover:text-orange transition-colors">
          Flights
        </Link>
        <Link href="/menu" className="hover:text-orange transition-colors">
          Menu
        </Link>
        <Link href="/my-bookings" className="hover:text-orange transition-colors hidden sm:inline">
          My bookings
        </Link>
        <Link
          href={session ? "/admin" : "/admin/login"}
          className="hover:text-orange transition-colors"
        >
          Admin
        </Link>
      </nav>
    </header>
  );
}
