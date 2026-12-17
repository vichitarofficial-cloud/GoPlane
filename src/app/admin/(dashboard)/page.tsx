import Link from "next/link";
import { db } from "@/db";
import { bookingMeals, bookings, flights, foodItems, luggageItems } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { StatusBadge } from "@/components/ui";
import { CLASS_LABEL, formatDateTime, isTravelClass, rupees } from "@/lib/utils";
import { count, desc, eq, ne, sum } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdmin();

  const [[flightCount], [bookingCount], [revenue], [mealCount], [bagCount], recent] = await Promise.all([
    db.select({ value: count() }).from(flights),
    db.select({ value: count() }).from(bookings).where(ne(bookings.status, "cancelled")),
    db.select({ value: sum(bookings.totalAmount) }).from(bookings).where(ne(bookings.status, "cancelled")),
    db.select({ value: sum(bookingMeals.quantity) }).from(bookingMeals),
    db.select({ value: count() }).from(luggageItems),
    db
      .select({ booking: bookings, flight: flights })
      .from(bookings)
      .innerJoin(flights, eq(bookings.flightId, flights.id))
      .orderBy(desc(bookings.createdAt))
      .limit(8),
  ]);
  const [menuCount] = await db.select({ value: count() }).from(foodItems).where(eq(foodItems.available, true));

  const stats = [
    { label: "Flights", value: String(flightCount.value), href: "/admin/flights" },
    { label: "Active bookings", value: String(bookingCount.value), href: "/admin/bookings" },
    { label: "Revenue", value: rupees(Number(revenue.value ?? 0)), href: "/admin/bookings" },
    { label: "Meals ordered", value: String(Number(mealCount.value ?? 0)), href: "/admin/menu" },
    { label: "Menu items live", value: String(menuCount.value), href: "/admin/menu" },
    { label: "Bags tracked", value: String(bagCount.value), href: "/admin/luggage" },
  ];

  return (
    <div>
      <p className="eyebrow">Overview</p>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">Manage your airline.</h1>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="panel p-6 hover:border-navy transition-colors">
            <p className="eyebrow !text-muted !text-[0.62rem]">{s.label}</p>
            <p className="mt-3 text-3xl font-extrabold">{s.value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <Link href="/admin/flights" className="panel p-8 hover:border-navy transition-colors">
          <h2 className="text-xl font-extrabold">Flight details →</h2>
          <p className="mt-2 text-sm text-muted">Add routes, set fares per class, delay or cancel flights.</p>
        </Link>
        <Link href="/admin/menu" className="panel p-8 hover:border-navy transition-colors">
          <h2 className="text-xl font-extrabold">Food menu →</h2>
          <p className="mt-2 text-sm text-muted">Manage dishes, prices, categories and availability.</p>
        </Link>
        <Link href="/admin/luggage" className="panel p-8 hover:border-navy transition-colors">
          <h2 className="text-xl font-extrabold">Luggage →</h2>
          <p className="mt-2 text-sm text-muted">Set allowances per class and track every checked bag.</p>
        </Link>
      </div>

      <section className="panel mt-10 overflow-x-auto">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h2 className="font-extrabold">Recent bookings</h2>
          <Link href="/admin/bookings" className="link-accent text-sm">
            View all →
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="p-6 text-muted text-sm">No bookings yet.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>PNR</th>
                <th>Passenger</th>
                <th>Flight</th>
                <th>Class</th>
                <th>Seat</th>
                <th>Total</th>
                <th>Status</th>
                <th>Booked</th>
              </tr>
            </thead>
            <tbody>
              {recent.map(({ booking, flight }) => (
                <tr key={booking.id}>
                  <td className="font-mono text-xs tracking-widest">
                    <Link href={`/bookings/${booking.pnr}`} className="hover:text-orange">
                      {booking.pnr}
                    </Link>
                  </td>
                  <td className="font-bold">{booking.passengerName}</td>
                  <td>
                    {flight.code} · {flight.origin} → {flight.destination}
                  </td>
                  <td>{CLASS_LABEL[isTravelClass(booking.travelClass) ? booking.travelClass : "economy"]}</td>
                  <td>{booking.seatNumber}</td>
                  <td className="font-bold">{rupees(booking.totalAmount)}</td>
                  <td>
                    <StatusBadge status={booking.status} />
                  </td>
                  <td className="text-muted text-xs">{formatDateTime(booking.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
