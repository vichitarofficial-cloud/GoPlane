import Link from "next/link";
import { db } from "@/db";
import { bookingMeals, bookings, flights, foodItems } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { AdminNotice } from "@/components/AdminNotice";
import { StatusBadge } from "@/components/ui";
import { BOOKING_STATUSES, CLASS_LABEL, formatDateTime, isTravelClass, rupees, titleCase } from "@/lib/utils";
import { asc, desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ flight?: string; msg?: string; error?: string }>;
}) {
  await requireAdmin();
  const { flight: flightFilter, msg, error } = await searchParams;
  const flightId = Number(flightFilter);

  const allFlights = await db.select().from(flights).orderBy(asc(flights.code));

  const baseQuery = db
    .select({ booking: bookings, flight: flights })
    .from(bookings)
    .innerJoin(flights, eq(bookings.flightId, flights.id))
    .orderBy(desc(bookings.createdAt));

  const rows = Number.isInteger(flightId) && flightId > 0
    ? await baseQuery.where(eq(bookings.flightId, flightId))
    : await baseQuery;

  const meals = await db
    .select({ bookingId: bookingMeals.bookingId, quantity: bookingMeals.quantity, name: foodItems.name })
    .from(bookingMeals)
    .innerJoin(foodItems, eq(bookingMeals.foodItemId, foodItems.id));
  const mealsFor = (id: number) =>
    meals
      .filter((m) => m.bookingId === id)
      .map((m) => `${m.quantity}× ${m.name}`)
      .join(", ");

  const revenue = rows
    .filter((r) => r.booking.status !== "cancelled")
    .reduce((s, r) => s + r.booking.totalAmount, 0);

  return (
    <div>
      <p className="eyebrow">Bookings</p>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">Passenger bookings</h1>
      <p className="mt-2 text-navy-soft">
        {rows.length} bookings · {rupees(revenue)} collected
      </p>

      <div className="mt-8">
        <AdminNotice msg={msg} error={error} />
      </div>

      <form method="get" className="panel p-6 flex flex-wrap items-end gap-4">
        <div className="min-w-[16rem]">
          <label className="field-label" htmlFor="flight">
            Filter by flight
          </label>
          <select id="flight" name="flight" className="field-input" defaultValue={flightFilter ?? ""}>
            <option value="">All flights</option>
            {allFlights.map((f) => (
              <option key={f.id} value={f.id}>
                {f.code} · {f.origin} → {f.destination}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-secondary !py-3">
          Apply
        </button>
        {flightFilter ? (
          <Link href="/admin/bookings" className="link-accent text-sm">
            Clear
          </Link>
        ) : null}
      </form>

      <section className="panel mt-6 overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>PNR</th>
              <th>Passenger</th>
              <th>Flight</th>
              <th>Class / Seat</th>
              <th>Meals</th>
              <th>Fare</th>
              <th>Luggage</th>
              <th>Total</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="text-muted">
                  No bookings found.
                </td>
              </tr>
            ) : (
              rows.map(({ booking, flight }) => (
                <tr key={booking.id}>
                  <td className="font-mono text-xs tracking-widest">
                    <Link href={`/bookings/${booking.pnr}`} className="hover:text-orange">
                      {booking.pnr}
                    </Link>
                    <p className="text-[0.65rem] text-muted mt-1 tracking-normal">{formatDateTime(booking.createdAt)}</p>
                  </td>
                  <td>
                    <p className="font-bold">{booking.passengerName}</p>
                    <p className="text-xs text-muted">{booking.mobile}</p>
                  </td>
                  <td>
                    <p className="font-bold">{flight.code}</p>
                    <p className="text-xs text-muted">
                      {flight.origin} → {flight.destination} · {flight.dayOfWeek} {flight.departureTime}
                    </p>
                  </td>
                  <td>
                    {CLASS_LABEL[isTravelClass(booking.travelClass) ? booking.travelClass : "economy"]} · {booking.seatNumber}
                  </td>
                  <td className="text-xs max-w-[12rem]">{mealsFor(booking.id) || <span className="text-muted">—</span>}</td>
                  <td>{rupees(booking.fare)}</td>
                  <td>{rupees(booking.luggageFee)}</td>
                  <td className="font-bold">{rupees(booking.totalAmount)}</td>
                  <td>
                    <form method="post" action="/api/admin/bookings" className="flex items-center gap-2">
                      <input type="hidden" name="_action" value="status" />
                      <input type="hidden" name="id" value={booking.id} />
                      <StatusBadge status={booking.status} />
                      <select
                        name="status"
                        defaultValue={booking.status}
                        className="border border-line px-2 py-1 text-xs bg-white"
                        aria-label={`Change status of ${booking.pnr}`}
                      >
                        {BOOKING_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {titleCase(s)}
                          </option>
                        ))}
                      </select>
                      <button type="submit" className="btn-secondary !px-2 !py-1 text-xs">
                        Set
                      </button>
                    </form>
                  </td>
                  <td>
                    <form method="post" action="/api/admin/bookings">
                      <input type="hidden" name="_action" value="delete" />
                      <input type="hidden" name="id" value={booking.id} />
                      <button type="submit" className="btn-danger !px-3 !py-1 text-xs">
                        Delete
                      </button>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
