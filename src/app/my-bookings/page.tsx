import Link from "next/link";
import { db } from "@/db";
import { bookings, flights } from "@/db/schema";
import { StatusBadge } from "@/components/ui";
import { CLASS_LABEL, isTravelClass, rupees } from "@/lib/utils";
import { desc, eq, or } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function MyBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();
  const digits = query.replace(/\D/g, "");

  const results = query
    ? await db
        .select({ booking: bookings, flight: flights })
        .from(bookings)
        .innerJoin(flights, eq(bookings.flightId, flights.id))
        .where(or(eq(bookings.pnr, query.toUpperCase()), eq(bookings.mobile, digits || "-")))
        .orderBy(desc(bookings.createdAt))
    : [];

  return (
    <div className="pb-16 pt-6">
      <p className="eyebrow">Manage booking</p>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">Find my bookings</h1>
      <p className="mt-3 text-navy-soft max-w-2xl">
        Enter the mobile number you booked with, or a PNR, to see your tickets, meals and luggage.
      </p>

      <form method="get" className="panel p-8 mt-8 max-w-3xl flex flex-col sm:flex-row gap-4 sm:items-end">
        <div className="flex-1">
          <label htmlFor="q" className="field-label">
            Mobile number or PNR
          </label>
          <input id="q" name="q" className="field-input" placeholder="9876543210 or GPABC123" defaultValue={query} />
        </div>
        <button type="submit" className="btn-primary">
          Search →
        </button>
      </form>

      {query ? (
        <section className="mt-10">
          {results.length === 0 ? (
            <p className="panel p-10 text-muted">No bookings found for “{query}”.</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {results.map(({ booking, flight }) => (
                <article key={booking.id} className="panel p-8 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-sm tracking-widest text-muted">{booking.pnr}</p>
                    <StatusBadge status={booking.status} />
                  </div>
                  <p className="text-lg">
                    {flight.origin} <span aria-hidden="true">→</span> {flight.destination}
                  </p>
                  <h2 className="text-2xl font-extrabold">{flight.code}</h2>
                  <p className="text-navy-soft">
                    {flight.dayOfWeek} · {flight.departureTime} · Seat {booking.seatNumber} ·{" "}
                    {CLASS_LABEL[isTravelClass(booking.travelClass) ? booking.travelClass : "economy"]}
                  </p>
                  <p className="text-sm text-muted">
                    {booking.passengerName} · {rupees(booking.totalAmount)}
                  </p>
                  <Link href={`/bookings/${booking.pnr}`} className="link-accent mt-2">
                    View ticket →
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
