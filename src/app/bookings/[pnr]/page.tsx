import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { bookingMeals, bookings, flights, foodItems, luggageItems, luggageRules } from "@/db/schema";
import { CategoryDot, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { CLASS_LABEL, formatDateTime, isTravelClass, rupees, titleCase } from "@/lib/utils";
import { asc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const MESSAGES: Record<string, { tone: "ok" | "err"; text: string }> = {
  meals: { tone: "ok", text: "Your meal selection has been updated." },
  bag: { tone: "ok", text: "Your bag has been added to this booking." },
  cancelled: { tone: "err", text: "This booking has been cancelled." },
  badweight: { tone: "err", text: "Bag weight must be between 1 and 40 kg." },
};

export default async function TicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ pnr: string }>;
  searchParams: Promise<{ new?: string; msg?: string }>;
}) {
  const { pnr: rawPnr } = await params;
  const { new: isNew, msg } = await searchParams;
  const pnr = rawPnr.toUpperCase();

  const [row] = await db
    .select({ booking: bookings, flight: flights })
    .from(bookings)
    .innerJoin(flights, eq(bookings.flightId, flights.id))
    .where(eq(bookings.pnr, pnr))
    .limit(1);
  if (!row) notFound();
  const { booking, flight } = row;

  const travelClass = isTravelClass(booking.travelClass) ? booking.travelClass : "economy";

  const [meals, bags, menu, [rule]] = await Promise.all([
    db
      .select({ line: bookingMeals, item: foodItems })
      .from(bookingMeals)
      .innerJoin(foodItems, eq(bookingMeals.foodItemId, foodItems.id))
      .where(eq(bookingMeals.bookingId, booking.id)),
    db.select().from(luggageItems).where(eq(luggageItems.bookingId, booking.id)).orderBy(asc(luggageItems.id)),
    db.select().from(foodItems).where(eq(foodItems.available, true)).orderBy(asc(foodItems.category), asc(foodItems.id)),
    db.select().from(luggageRules).where(eq(luggageRules.travelClass, travelClass)).limit(1),
  ]);

  const totalKg = bags.reduce((s, b) => s + b.weightKg, 0);
  const active = booking.status !== "cancelled";
  const message = msg ? MESSAGES[msg] : null;

  return (
    <div className="pb-16 pt-6">
      <p className="eyebrow">{isNew ? "Booking confirmed" : "Your ticket"}</p>
      <h1 className="mt-6 text-5xl md:text-7xl font-extrabold tracking-tight text-navy leading-none">
        {flight.origin} <span aria-hidden="true">→</span> {flight.destination}
      </h1>
      <p className="mt-6 text-xl text-navy-soft">
        {flight.code} · {flight.dayOfWeek} at {flight.departureTime}
      </p>

      {isNew ? (
        <div className="alert-success mt-6 max-w-3xl">
          Your seat is booked! Save your PNR <strong>{booking.pnr}</strong> to find this ticket later.
        </div>
      ) : null}
      {message ? (
        <div className={`${message.tone === "ok" ? "alert-success" : "alert-error"} mt-6 max-w-3xl`}>
          {message.text}
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {/* Boarding pass */}
        <section className="panel p-10 lg:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow !text-muted">PNR</p>
              <p className="mt-2 text-4xl font-extrabold tracking-tight">{booking.pnr}</p>
            </div>
            <StatusBadge status={booking.status} />
          </div>

          <dl className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-navy">
            <div>
              <dt className="eyebrow !text-muted !text-[0.62rem]">Passenger</dt>
              <dd className="mt-2 font-bold">{booking.passengerName}</dd>
            </div>
            <div>
              <dt className="eyebrow !text-muted !text-[0.62rem]">Mobile</dt>
              <dd className="mt-2 font-bold">{booking.mobile}</dd>
            </div>
            <div>
              <dt className="eyebrow !text-muted !text-[0.62rem]">Class</dt>
              <dd className="mt-2 font-bold">{CLASS_LABEL[travelClass]}</dd>
            </div>
            <div>
              <dt className="eyebrow !text-muted !text-[0.62rem]">Seat</dt>
              <dd className="mt-2 font-bold">{booking.seatNumber}</dd>
            </div>
            <div>
              <dt className="eyebrow !text-muted !text-[0.62rem]">Departs</dt>
              <dd className="mt-2 font-bold">{flight.departureTime}</dd>
            </div>
            <div>
              <dt className="eyebrow !text-muted !text-[0.62rem]">Arrives</dt>
              <dd className="mt-2 font-bold">{flight.arrivalTime}</dd>
            </div>
            <div>
              <dt className="eyebrow !text-muted !text-[0.62rem]">Aircraft</dt>
              <dd className="mt-2 font-bold">{flight.aircraft}</dd>
            </div>
            <div>
              <dt className="eyebrow !text-muted !text-[0.62rem]">Booked on</dt>
              <dd className="mt-2 font-bold">{formatDateTime(booking.createdAt)}</dd>
            </div>
          </dl>

          <div className="mt-8 border-t border-line pt-6">
            <dl className="grid grid-cols-2 gap-y-2 max-w-md">
              <dt>Fare</dt>
              <dd className="text-right font-bold">{rupees(booking.fare)}</dd>
              <dt>Meals</dt>
              <dd className="text-right font-bold">{rupees(booking.mealTotal)}</dd>
              <dt>Extra luggage</dt>
              <dd className="text-right font-bold">{rupees(booking.luggageFee)}</dd>
              <dt className="text-lg font-extrabold pt-3 border-t border-line">Total paid</dt>
              <dd className="text-right text-lg font-extrabold pt-3 border-t border-line">
                {rupees(booking.totalAmount)}
              </dd>
            </dl>
          </div>

          {active ? (
            <form method="post" action={`/api/bookings/${booking.pnr}`} className="mt-8">
              <input type="hidden" name="_action" value="cancel" />
              <input type="hidden" name="pnr" value={booking.pnr} />
              <SubmitButton className="btn-danger" pendingText="Cancelling…">
                Cancel this booking
              </SubmitButton>
            </form>
          ) : null}
        </section>

        {/* Luggage */}
        <section className="panel p-10">
          <p className="eyebrow">Luggage</p>
          <p className="mt-4 text-sm text-navy-soft">
            Allowance: <strong>{rule?.cabinKg ?? 7} kg cabin</strong> + <strong>{rule?.checkedKg ?? 15} kg checked</strong>.
            Extra {rupees(rule?.extraFeePerKg ?? 500)}/kg.
          </p>
          {bags.length === 0 ? (
            <p className="mt-4 text-muted text-sm">No checked bags on this booking.</p>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-line">
              {bags.map((bag) => (
                <li key={bag.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs tracking-widest text-muted">{bag.tagNumber}</p>
                    <p className="font-bold">{bag.weightKg} kg</p>
                  </div>
                  <StatusBadge status={bag.status} />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm text-navy-soft">
            Total checked: <strong>{totalKg} kg</strong>
          </p>
          {active ? (
            <form method="post" action={`/api/bookings/${booking.pnr}`} className="mt-6 flex items-end gap-3">
              <input type="hidden" name="_action" value="luggage" />
              <input type="hidden" name="pnr" value={booking.pnr} />
              <div className="flex-1">
                <label htmlFor="weightKg" className="field-label !text-sm">
                  Add a bag (kg)
                </label>
                <input id="weightKg" name="weightKg" type="number" min={1} max={40} className="field-input" required />
              </div>
              <SubmitButton className="btn-secondary !py-3" pendingText="Adding…">
                Add
              </SubmitButton>
            </form>
          ) : null}
        </section>
      </div>

      {/* Meals */}
      <section className="panel p-10 mt-6">
        <p className="eyebrow">Select food to eat</p>
        <h2 className="mt-3 text-2xl font-extrabold">Your on-board meals</h2>
        {meals.length ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {meals.map(({ line, item }) => (
              <li key={line.id} className="badge badge-blue !normal-case !tracking-normal !text-sm !font-sans">
                {line.quantity} × {item.name} · {rupees(line.quantity * line.unitPrice)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-muted text-sm">No meals selected yet.</p>
        )}

        {active ? (
          <form method="post" action={`/api/bookings/${booking.pnr}`} className="mt-6">
            <input type="hidden" name="_action" value="meals" />
            <input type="hidden" name="pnr" value={booking.pnr} />
            <ul className="flex flex-col divide-y divide-line border-y border-line">
              {menu.map((item) => {
                const current = meals.find((m) => m.item.id === item.id)?.line.quantity ?? 0;
                return (
                  <li key={item.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="flex items-start gap-3">
                      <CategoryDot category={item.category} />
                      <div>
                        <p className="font-bold">
                          {item.name} <span className="font-medium text-navy-soft">· {rupees(item.price)}</span>
                        </p>
                        <p className="text-xs text-muted">{titleCase(item.category)}</p>
                      </div>
                    </div>
                    <input
                      type="number"
                      name={`meal_${item.id}`}
                      min={0}
                      max={5}
                      defaultValue={current}
                      className="qty-input"
                      aria-label={`${item.name} quantity`}
                    />
                  </li>
                );
              })}
            </ul>
            <SubmitButton className="btn-primary mt-6" pendingText="Saving…">
              Save meal selection →
            </SubmitButton>
          </form>
        ) : null}
      </section>

      <div className="mt-8 flex flex-wrap gap-6">
        <Link href="/my-bookings" className="link-accent">
          Find all my bookings →
        </Link>
        <Link href="/flights" className="link-accent">
          Book another flight →
        </Link>
      </div>
    </div>
  );
}
