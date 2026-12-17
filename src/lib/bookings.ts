import { db } from "@/db";
import { bookingMeals, bookings, luggageItems, luggageRules } from "@/db/schema";
import { isTravelClass } from "@/lib/utils";
import { eq, sum } from "drizzle-orm";

/** Recomputes luggage fee (from all bags) and total for a booking. */
export async function recomputeTotals(bookingId: number) {
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking) return;

  const [{ kg }] = await db
    .select({ kg: sum(luggageItems.weightKg) })
    .from(luggageItems)
    .where(eq(luggageItems.bookingId, bookingId));
  const totalKg = Number(kg ?? 0);

  const travelClass = isTravelClass(booking.travelClass) ? booking.travelClass : "economy";
  const [rule] = await db.select().from(luggageRules).where(eq(luggageRules.travelClass, travelClass)).limit(1);
  const allowance = rule?.checkedKg ?? 15;
  const feePerKg = rule?.extraFeePerKg ?? 500;
  const luggageFee = totalKg > allowance ? (totalKg - allowance) * feePerKg : 0;

  const meals = await db.select().from(bookingMeals).where(eq(bookingMeals.bookingId, bookingId));
  const mealTotal = meals.reduce((s, m) => s + m.quantity * m.unitPrice, 0);

  await db
    .update(bookings)
    .set({ luggageFee, mealTotal, totalAmount: booking.fare + mealTotal + luggageFee })
    .where(eq(bookings.id, bookingId));
}

