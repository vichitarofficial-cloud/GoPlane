import { db } from "@/db";
import { bookings } from "@/db/schema";
import { adminGuard } from "@/lib/auth";
import { int, readForm, seeOther, str, withParams } from "@/lib/http";
import { BOOKING_STATUSES } from "@/lib/utils";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const BASE = "/admin/bookings";

export function GET() {
  return seeOther(BASE);
}

/** _action = status | delete */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;

  const form = await readForm(req);
  const action = str(form, "_action");
  const id = int(form, "id");

  if (action === "status") {
    const status = str(form, "status");
    if ((BOOKING_STATUSES as readonly string[]).includes(status)) {
      await db.update(bookings).set({ status }).where(eq(bookings.id, id));
    }
    return seeOther(withParams(BASE, { msg: "updated" }));
  }

  if (action === "delete") {
    await db.delete(bookings).where(eq(bookings.id, id));
    return seeOther(withParams(BASE, { msg: "deleted" }));
  }

  return seeOther(withParams(BASE, { error: "Unknown action." }));
}
