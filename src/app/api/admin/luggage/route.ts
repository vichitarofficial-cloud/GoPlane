import { db } from "@/db";
import { bookings, luggageItems, luggageRules } from "@/db/schema";
import { adminGuard } from "@/lib/auth";
import { recomputeTotals } from "@/lib/bookings";
import { int, readForm, seeOther, str, withParams } from "@/lib/http";
import { LUGGAGE_STATUSES, generateTagNumber, isTravelClass } from "@/lib/utils";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const BASE = "/admin/luggage";

export function GET() {
  return seeOther(BASE);
}

/** _action = rule | bag | bag-status | bag-delete */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;

  const form = await readForm(req);
  const action = str(form, "_action");

  if (action === "rule") {
    const travelClass = str(form, "travelClass");
    const cabinKg = int(form, "cabinKg");
    const checkedKg = int(form, "checkedKg");
    const extraFeePerKg = int(form, "extraFeePerKg");
    if (!isTravelClass(travelClass)) return seeOther(withParams(BASE, { error: "Invalid travel class." }));
    if (cabinKg < 0 || checkedKg < 0 || extraFeePerKg < 0) {
      return seeOther(withParams(BASE, { error: "Values cannot be negative." }));
    }
    await db
      .insert(luggageRules)
      .values({ travelClass, cabinKg, checkedKg, extraFeePerKg })
      .onConflictDoUpdate({ target: luggageRules.travelClass, set: { cabinKg, checkedKg, extraFeePerKg } });
    return seeOther(withParams(BASE, { msg: "rules" }));
  }

  if (action === "bag") {
    const pnr = str(form, "pnr").toUpperCase();
    const weightKg = int(form, "weightKg");
    const note = str(form, "note");
    if (weightKg < 1 || weightKg > 60) {
      return seeOther(withParams(BASE, { error: "Weight must be between 1 and 60 kg." }));
    }
    const [booking] = await db.select().from(bookings).where(eq(bookings.pnr, pnr)).limit(1);
    if (!booking) return seeOther(withParams(BASE, { error: `No booking found for PNR ${pnr}.` }));
    await db.insert(luggageItems).values({
      bookingId: booking.id,
      tagNumber: generateTagNumber(),
      weightKg,
      status: "checked_in",
      note: note || "Added by admin",
    });
    await recomputeTotals(booking.id);
    return seeOther(withParams(BASE, { msg: "bag" }));
  }

  if (action === "bag-status") {
    const id = int(form, "id");
    const status = str(form, "status");
    if ((LUGGAGE_STATUSES as readonly string[]).includes(status)) {
      await db.update(luggageItems).set({ status }).where(eq(luggageItems.id, id));
    }
    return seeOther(withParams(BASE, { msg: "updated" }));
  }

  if (action === "bag-delete") {
    const id = int(form, "id");
    const [bag] = await db.select().from(luggageItems).where(eq(luggageItems.id, id)).limit(1);
    if (bag) {
      await db.delete(luggageItems).where(eq(luggageItems.id, id));
      await recomputeTotals(bag.bookingId);
    }
    return seeOther(withParams(BASE, { msg: "deleted" }));
  }

  return seeOther(withParams(BASE, { error: "Unknown action." }));
}
