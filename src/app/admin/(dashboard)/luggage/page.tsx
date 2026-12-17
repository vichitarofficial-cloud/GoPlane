import Link from "next/link";
import { db } from "@/db";
import { bookings, flights, luggageItems, luggageRules } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { AdminNotice } from "@/components/AdminNotice";
import { StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { CLASS_LABEL, LUGGAGE_STATUSES, TRAVEL_CLASSES, rupees, titleCase } from "@/lib/utils";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function AdminLuggagePage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; error?: string }>;
}) {
  await requireAdmin();
  const { msg, error } = await searchParams;

  const [rules, bags] = await Promise.all([
    db.select().from(luggageRules),
    db
      .select({ bag: luggageItems, booking: bookings, flight: flights })
      .from(luggageItems)
      .innerJoin(bookings, eq(luggageItems.bookingId, bookings.id))
      .innerJoin(flights, eq(bookings.flightId, flights.id))
      .orderBy(desc(luggageItems.createdAt)),
  ]);

  const totalKg = bags.reduce((s, b) => s + b.bag.weightKg, 0);

  return (
    <div>
      <p className="eyebrow">Luggage management</p>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">Luggage</h1>
      <p className="mt-2 text-navy-soft">
        Set the free allowance and excess fee for each travel class, then track every checked bag by tag number.
      </p>

      <div className="mt-8">
        <AdminNotice msg={msg} error={error} />
      </div>

      {/* Allowance rules */}
      <section>
        <h2 className="text-xl font-extrabold mb-4">Allowances per class</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {TRAVEL_CLASSES.map((cls) => {
            const rule = rules.find((r) => r.travelClass === cls);
            return (
              <form key={cls} method="post" action="/api/admin/luggage" className="panel p-6 flex flex-col gap-4">
                <input type="hidden" name="_action" value="rule" />
                <input type="hidden" name="travelClass" value={cls} />
                <h3 className="text-lg font-extrabold">{CLASS_LABEL[cls]}</h3>
                <div>
                  <label className="field-label !text-sm" htmlFor={`cabin-${cls}`}>
                    Cabin allowance (kg)
                  </label>
                  <input
                    id={`cabin-${cls}`}
                    name="cabinKg"
                    type="number"
                    min={0}
                    className="field-input"
                    defaultValue={rule?.cabinKg ?? 7}
                    required
                  />
                </div>
                <div>
                  <label className="field-label !text-sm" htmlFor={`checked-${cls}`}>
                    Checked allowance (kg)
                  </label>
                  <input
                    id={`checked-${cls}`}
                    name="checkedKg"
                    type="number"
                    min={0}
                    className="field-input"
                    defaultValue={rule?.checkedKg ?? 15}
                    required
                  />
                </div>
                <div>
                  <label className="field-label !text-sm" htmlFor={`fee-${cls}`}>
                    Excess fee per kg (₹)
                  </label>
                  <input
                    id={`fee-${cls}`}
                    name="extraFeePerKg"
                    type="number"
                    min={0}
                    className="field-input"
                    defaultValue={rule?.extraFeePerKg ?? 500}
                    required
                  />
                </div>
                <SubmitButton className="btn-secondary" pendingText="Saving…">
                  Save {CLASS_LABEL[cls]}
                </SubmitButton>
              </form>
            );
          })}
        </div>
      </section>

      {/* Add bag */}
      <section className="panel p-8 mt-8">
        <h2 className="text-xl font-extrabold mb-4">Check in a bag</h2>
        <form method="post" action="/api/admin/luggage" className="grid gap-5 md:grid-cols-4 items-end">
          <input type="hidden" name="_action" value="bag" />
          <div>
            <label className="field-label" htmlFor="pnr">
              Booking PNR
            </label>
            <input id="pnr" name="pnr" className="field-input uppercase" placeholder="GPABC123" required />
          </div>
          <div>
            <label className="field-label" htmlFor="weightKg">
              Weight (kg)
            </label>
            <input id="weightKg" name="weightKg" type="number" min={1} max={60} className="field-input" required />
          </div>
          <div>
            <label className="field-label" htmlFor="note">
              Note
            </label>
            <input id="note" name="note" className="field-input" placeholder="Fragile, suitcase, etc." />
          </div>
          <SubmitButton className="btn-primary" pendingText="Adding…">
            Add bag →
          </SubmitButton>
        </form>
        <p className="mt-3 text-xs text-muted">
          Excess fees are recalculated automatically against the passenger's class allowance.
        </p>
      </section>

      {/* Bags table */}
      <section className="panel mt-8 overflow-x-auto">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h2 className="font-extrabold">Checked bags</h2>
          <p className="text-sm text-muted">
            {bags.length} bags · {totalKg} kg total
          </p>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Tag</th>
              <th>Passenger</th>
              <th>Flight</th>
              <th>Weight</th>
              <th>Note</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {bags.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-muted">
                  No bags checked in yet.
                </td>
              </tr>
            ) : (
              bags.map(({ bag, booking, flight }) => (
                <tr key={bag.id}>
                  <td className="font-mono text-xs tracking-widest">{bag.tagNumber}</td>
                  <td>
                    <p className="font-bold">{booking.passengerName}</p>
                    <Link href={`/bookings/${booking.pnr}`} className="text-xs text-muted hover:text-orange">
                      {booking.pnr} · {titleCase(booking.travelClass)}
                    </Link>
                  </td>
                  <td>
                    {flight.code} · {flight.origin} → {flight.destination}
                  </td>
                  <td className="font-bold">{bag.weightKg} kg</td>
                  <td className="text-muted text-xs max-w-[12rem]">{bag.note || "—"}</td>
                  <td>
                    <form method="post" action="/api/admin/luggage" className="flex items-center gap-2">
                      <input type="hidden" name="_action" value="bag-status" />
                      <input type="hidden" name="id" value={bag.id} />
                      <StatusBadge status={bag.status} />
                      <select
                        name="status"
                        defaultValue={bag.status}
                        className="border border-line px-2 py-1 text-xs bg-white"
                        aria-label={`Change status of ${bag.tagNumber}`}
                      >
                        {LUGGAGE_STATUSES.map((s) => (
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
                    <form method="post" action="/api/admin/luggage">
                      <input type="hidden" name="_action" value="bag-delete" />
                      <input type="hidden" name="id" value={bag.id} />
                      <button type="submit" className="btn-danger !px-3 !py-1 text-xs">
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <p className="px-6 py-3 text-xs text-muted border-t border-line">
          Fee reference: {rules.map((r) => `${titleCase(r.travelClass)} ${r.checkedKg} kg free, then ${rupees(r.extraFeePerKg)}/kg`).join(" · ")}
        </p>
      </section>
    </div>
  );
}
