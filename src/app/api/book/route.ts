import { db } from "@/db";
import { bookingMeals, bookings, flights, foodItems, luggageItems, luggageRules } from "@/db/schema";
import { forbidden, int, isCrossSite, readForm, seeOther, str, withParams } from "@/lib/http";
import { assignSeat, fareFor, generatePnr, generateTagNumber, isTravelClass } from "@/lib/utils";
import { and, count, eq, inArray, ne } from "drizzle-orm";

export const dynamic = "force-dynamic";

export function GET() {
  return seeOther("/flights");
}

/** Creates a booking from the plain HTML booking form and redirects to the ticket page. */
export async function POST(req: Request) {
  const form = await readForm(req);
  const flightId = int(form, "flightId");
  const passengerName = str(form, "passengerName");
  const mobile = str(form, "mobile").replace(/\D/g, "");
  const travelClass = str(form, "travelClass") || "economy";
  const checkedKg = Math.max(0, int(form, "checkedKg"));

  const fail = (error: string) =>
    seeOther(
      withParams(`/book/${flightId}`, { error, name: passengerName, mobile, cls: travelClass, kg: checkedKg }),
    );

  if (flightId <= 0) return seeOther("/flights");
  if (passengerName.length < 2) return fail("Please enter the passenger's full name.");
  if (!/^\d{10}$/.test(mobile)) return fail("Please enter a valid 10-digit mobile number.");
  if (!isTravelClass(travelClass)) return fail("Please choose a travel class.");
  if (checkedKg > 60) return fail("Checked luggage cannot exceed 60 kg per passenger.");

  const [flight] = await db.select().from(flights).where(eq(flights.id, flightId)).limit(1);
  if (!flight) return seeOther("/flights");
  if (flight.status === "cancelled") return fail("This flight has been cancelled.");

  // Seat availability
  const [{ value: bookedCount }] = await db
    .select({ value: count() })
    .from(bookings)
    .where(and(eq(bookings.flightId, flightId), ne(bookings.status, "cancelled")));
  if (bookedCount >= flight.seatsTotal) return fail("Sorry, this flight is sold out.");

  const [{ value: classCount }] = await db
    .select({ value: count() })
    .from(bookings)
    .where(
      and(eq(bookings.flightId, flightId), eq(bookings.travelClass, travelClass), ne(bookings.status, "cancelled")),
    );

  // Meals: fields are named meal_<foodItemId> with a quantity value
  const requested: { id: number; qty: number }[] = [];
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("meal_")) continue;
    const id = Number(key.slice(5));
    const qty = Math.min(5, Math.max(0, Math.floor(Number(value) || 0)));
    if (Number.isInteger(id) && qty > 0) requested.push({ id, qty });
  }

  const items = requested.length
    ? await db
        .select()
        .from(foodItems)
        .where(
          and(
            inArray(
              foodItems.id,
              requested.map((r) => r.id),
            ),
            eq(foodItems.available, true),
          ),
        )
    : [];

  const mealLines = requested
    .map((r) => {
      const item = items.find((i) => i.id === r.id);
      return item ? { foodItemId: item.id, quantity: r.qty, unitPrice: item.price } : null;
    })
    .filter((line): line is NonNullable<typeof line> => line !== null);
  const mealTotal = mealLines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);

  // Luggage fee based on the class allowance
  const [rule] = await db.select().from(luggageRules).where(eq(luggageRules.travelClass, travelClass)).limit(1);
  const allowance = rule?.checkedKg ?? 15;
  const feePerKg = rule?.extraFeePerKg ?? 500;
  const luggageFee = checkedKg > allowance ? (checkedKg - allowance) * feePerKg : 0;

  const fare = fareFor(flight, travelClass);
  const totalAmount = fare + mealTotal + luggageFee;
  const seatNumber = assignSeat(travelClass, classCount);

  let pnr = generatePnr();
  let inserted: { id: number } | undefined;
  for (let attempt = 0; attempt < 5 && !inserted; attempt++) {
    try {
      [inserted] = await db
        .insert(bookings)
        .values({
          pnr,
          flightId,
          passengerName,
          mobile,
          travelClass,
          seatNumber,
          fare,
          luggageFee,
          mealTotal,
          totalAmount,
        })
        .returning({ id: bookings.id });
    } catch {
      pnr = generatePnr(); // extremely unlikely PNR collision – retry
    }
  }
  if (!inserted) return fail("Could not create the booking. Please try again.");
  const bookingId = inserted.id;

  if (mealLines.length) {
    await db.insert(bookingMeals).values(mealLines.map((l) => ({ ...l, bookingId })));
  }
  if (checkedKg > 0) {
    await db.insert(luggageItems).values({
      bookingId,
      tagNumber: generateTagNumber(),
      weightKg: checkedKg,
      status: "checked_in",
      note: "Declared at booking",
    });
  }

  return seeOther(`/bookings/${pnr}?new=1`);
}
