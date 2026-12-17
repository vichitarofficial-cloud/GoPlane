import { db } from "@/db";
import { bookingMeals, bookings, foodItems, luggageItems } from "@/db/schema";
import { recomputeTotals } from "@/lib/bookings";
import { forbidden, int, isCrossSite, readForm, seeOther, str } from "@/lib/http";
import { generateTagNumber } from "@/lib/utils";
import { and, eq, inArray } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ pnr: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { pnr } = await params;
  return seeOther(`/bookings/${pnr.toUpperCase()}`);
}

/** Passenger self-service: _action = meals | luggage | cancel */
export async function POST(req: Request, { params }: Ctx) {
  const { pnr: raw } = await params;
  const pnr = raw.toUpperCase();
  const back = (msg: string) => seeOther(`/bookings/${pnr}?msg=${msg}`);

  const [booking] = await db.select().from(bookings).where(eq(bookings.pnr, pnr)).limit(1);
  if (!booking) return seeOther("/my-bookings");

  const form = await readForm(req);
  const action = str(form, "_action");

  if (action === "cancel") {
    await db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, booking.id));
    return back("cancelled");
  }

  if (booking.status === "cancelled") return back("cancelled");

  if (action === "meals") {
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

    await db.delete(bookingMeals).where(eq(bookingMeals.bookingId, booking.id));
    const lines = requested
      .map((r) => {
        const item = items.find((i) => i.id === r.id);
        return item ? { bookingId: booking.id, foodItemId: item.id, quantity: r.qty, unitPrice: item.price } : null;
      })
      .filter((l): l is NonNullable<typeof l> => l !== null);
    if (lines.length) await db.insert(bookingMeals).values(lines);

    await recomputeTotals(booking.id);
    return back("meals");
  }

  if (action === "luggage") {
    const weightKg = int(form, "weightKg");
    if (weightKg < 1 || weightKg > 40) return back("badweight");
    await db.insert(luggageItems).values({
      bookingId: booking.id,
      tagNumber: generateTagNumber(),
      weightKg,
      status: "checked_in",
      note: "Added by passenger",
    });
    await recomputeTotals(booking.id);
    return back("bag");
  }

  return seeOther(`/bookings/${pnr}`);
}
