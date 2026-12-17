import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { bookings, flights, foodItems, luggageRules } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { and, asc, count, eq, ne } from "drizzle-orm";
import { BookingForm } from "./BookingForm";

export const dynamic = "force-dynamic";

export default async function BookFlightPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; name?: string; mobile?: string; cls?: string; kg?: string }>;
}) {
  await ensureSeeded();
  const { id } = await params;
  const { error, ...defaults } = await searchParams;
  const flightId = Number(id);
  if (!Number.isInteger(flightId)) notFound();

  const [flight] = await db.select().from(flights).where(eq(flights.id, flightId)).limit(1);
  if (!flight) notFound();

  const [menu, rules, [{ value: booked }]] = await Promise.all([
    db.select().from(foodItems).where(eq(foodItems.available, true)).orderBy(asc(foodItems.category), asc(foodItems.id)),
    db.select().from(luggageRules),
    db
      .select({ value: count() })
      .from(bookings)
      .where(and(eq(bookings.flightId, flightId), ne(bookings.status, "cancelled"))),
  ]);

  const seatsLeft = Math.max(0, flight.seatsTotal - booked);

  return (
    <div className="pb-16 pt-6">
      <p className="eyebrow">Book your seat</p>
      <h1 className="mt-6 text-6xl md:text-8xl font-extrabold tracking-tight text-navy leading-none">
        {flight.origin} <span aria-hidden="true">→</span> {flight.destination}
      </h1>
      <p className="mt-6 text-xl text-navy-soft">
        {flight.code} · {flight.dayOfWeek} at {flight.departureTime}
        <span className="text-muted"> · arrives {flight.arrivalTime} · {flight.aircraft}</span>
      </p>
      <p className="mt-2 text-sm text-muted">
        {seatsLeft} of {flight.seatsTotal} seats available
      </p>

      <div className="mt-8 max-w-4xl">
        {flight.status === "cancelled" ? (
          <div className="panel p-12">
            <p className="alert-error">This flight has been cancelled and cannot be booked.</p>
            <Link href="/flights" className="link-accent inline-block mt-6">
              ← Back to flights
            </Link>
          </div>
        ) : seatsLeft === 0 ? (
          <div className="panel p-12">
            <p className="alert-error">This flight is sold out.</p>
            <Link href="/flights" className="link-accent inline-block mt-6">
              ← Back to flights
            </Link>
          </div>
        ) : (
          <>
            {flight.status === "delayed" ? (
              <p className="alert-error mb-6">Heads up: this flight is currently marked as delayed.</p>
            ) : null}
            <BookingForm flight={flight} menu={menu} rules={rules} error={error} defaults={defaults} />
          </>
        )}
      </div>
    </div>
  );
}
