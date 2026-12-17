import Link from "next/link";
import { db } from "@/db";
import { bookings, flights } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { AdminNotice } from "@/components/AdminNotice";
import { StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { DAYS, FLIGHT_STATUSES, rupees, titleCase } from "@/lib/utils";
import { asc, count, ne } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function AdminFlightsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; msg?: string; error?: string }>;
}) {
  await requireAdmin();
  const { edit, msg, error } = await searchParams;

  const allFlights = await db.select().from(flights).orderBy(asc(flights.id));
  const seatCounts = await db
    .select({ flightId: bookings.flightId, value: count() })
    .from(bookings)
    .where(ne(bookings.status, "cancelled"))
    .groupBy(bookings.flightId);
  const bookedFor = (id: number) => seatCounts.find((c) => c.flightId === id)?.value ?? 0;

  const editing = edit ? allFlights.find((f) => f.id === Number(edit)) : undefined;

  return (
    <div>
      <p className="eyebrow">Flight details</p>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">Flights</h1>
      <p className="mt-2 text-navy-soft">Add new routes, update schedules and fares, or change a flight's status.</p>

      <div className="mt-8">
        <AdminNotice msg={msg} error={error} />
      </div>

      {/* Add / edit form */}
      <form method="post" action="/api/admin/flights" className="panel p-8" key={editing?.id ?? "new"}>
        <div className="flex items-center justify-between gap-4 mb-6">
          <h2 className="text-xl font-extrabold">{editing ? `Edit ${editing.code}` : "Add a flight"}</h2>
          {editing ? (
            <Link href="/admin/flights" className="btn-secondary !py-2 text-sm">
              Cancel edit
            </Link>
          ) : null}
        </div>
        <input type="hidden" name="_action" value={editing ? "update" : "create"} />
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}

        <div className="grid gap-5 md:grid-cols-3">
          <div>
            <label className="field-label" htmlFor="code">
              Flight code
            </label>
            <input id="code" name="code" className="field-input" placeholder="GP 101" required defaultValue={editing?.code} />
          </div>
          <div>
            <label className="field-label" htmlFor="origin">
              Origin
            </label>
            <input id="origin" name="origin" className="field-input" placeholder="Delhi" required defaultValue={editing?.origin} />
          </div>
          <div>
            <label className="field-label" htmlFor="destination">
              Destination
            </label>
            <input
              id="destination"
              name="destination"
              className="field-input"
              placeholder="Mumbai"
              required
              defaultValue={editing?.destination}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="dayOfWeek">
              Day
            </label>
            <select id="dayOfWeek" name="dayOfWeek" className="field-input" defaultValue={editing?.dayOfWeek ?? "Monday"}>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="departureTime">
              Departure (HH:MM)
            </label>
            <input
              id="departureTime"
              name="departureTime"
              type="time"
              className="field-input"
              required
              defaultValue={editing?.departureTime ?? "09:30"}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="arrivalTime">
              Arrival (HH:MM)
            </label>
            <input
              id="arrivalTime"
              name="arrivalTime"
              type="time"
              className="field-input"
              required
              defaultValue={editing?.arrivalTime ?? "11:30"}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="aircraft">
              Aircraft
            </label>
            <input
              id="aircraft"
              name="aircraft"
              className="field-input"
              placeholder="Airbus A320"
              defaultValue={editing?.aircraft ?? "Airbus A320"}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="seatsTotal">
              Total seats
            </label>
            <input
              id="seatsTotal"
              name="seatsTotal"
              type="number"
              min={1}
              max={600}
              className="field-input"
              required
              defaultValue={editing?.seatsTotal ?? 180}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="status">
              Status
            </label>
            <select id="status" name="status" className="field-input" defaultValue={editing?.status ?? "scheduled"}>
              {FLIGHT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="economyFare">
              Economy fare (₹)
            </label>
            <input
              id="economyFare"
              name="economyFare"
              type="number"
              min={1}
              className="field-input"
              required
              defaultValue={editing?.economyFare ?? 5000}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="middleFare">
              Middle fare (₹)
            </label>
            <input
              id="middleFare"
              name="middleFare"
              type="number"
              min={1}
              className="field-input"
              required
              defaultValue={editing?.middleFare ?? 7200}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="businessFare">
              Business fare (₹)
            </label>
            <input
              id="businessFare"
              name="businessFare"
              type="number"
              min={1}
              className="field-input"
              required
              defaultValue={editing?.businessFare ?? 9500}
            />
          </div>
        </div>

        <SubmitButton className="btn-primary mt-6" pendingText="Saving…">
          {editing ? "Save changes →" : "Add flight →"}
        </SubmitButton>
      </form>

      {/* Table */}
      <section className="panel mt-8 overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Route</th>
              <th>Schedule</th>
              <th>Aircraft</th>
              <th>Seats</th>
              <th>Fares (E / M / B)</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {allFlights.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-muted">
                  No flights yet – add your first one above.
                </td>
              </tr>
            ) : (
              allFlights.map((f) => (
                <tr key={f.id}>
                  <td className="font-extrabold">{f.code}</td>
                  <td>
                    {f.origin} → {f.destination}
                  </td>
                  <td>
                    {f.dayOfWeek} · {f.departureTime}–{f.arrivalTime}
                  </td>
                  <td className="text-muted">{f.aircraft}</td>
                  <td>
                    {bookedFor(f.id)} / {f.seatsTotal}
                  </td>
                  <td className="whitespace-nowrap">
                    {rupees(f.economyFare)} / {rupees(f.middleFare)} / {rupees(f.businessFare)}
                  </td>
                  <td>
                    <form method="post" action="/api/admin/flights" className="flex items-center gap-2">
                      <input type="hidden" name="_action" value="status" />
                      <input type="hidden" name="id" value={f.id} />
                      <StatusBadge status={f.status} />
                      <select
                        name="status"
                        defaultValue={f.status}
                        className="border border-line px-2 py-1 text-xs bg-white"
                        aria-label={`Change status of ${f.code}`}
                      >
                        {FLIGHT_STATUSES.map((s) => (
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
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/flights?edit=${f.id}`} className="btn-secondary !px-3 !py-1 text-xs">
                        Edit
                      </Link>
                      <form method="post" action="/api/admin/flights">
                        <input type="hidden" name="_action" value="delete" />
                        <input type="hidden" name="id" value={f.id} />
                        <button type="submit" className="btn-danger !px-3 !py-1 text-xs">
                          Delete
                        </button>
                      </form>
                    </div>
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
