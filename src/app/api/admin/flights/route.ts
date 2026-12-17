import { db } from "@/db";
import { flights } from "@/db/schema";
import { adminGuard } from "@/lib/auth";
import { int, readForm, seeOther, str, withParams } from "@/lib/http";
import { DAYS, FLIGHT_STATUSES } from "@/lib/utils";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const BASE = "/admin/flights";

type Parsed = { error: string; value?: undefined } | { error: null; value: typeof flights.$inferInsert };

function isTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function readFlight(form: FormData): Parsed {
  const code = str(form, "code").toUpperCase();
  const origin = str(form, "origin");
  const destination = str(form, "destination");
  const dayOfWeek = str(form, "dayOfWeek");
  const departureTime = str(form, "departureTime");
  const arrivalTime = str(form, "arrivalTime");
  const aircraft = str(form, "aircraft") || "Airbus A320";
  const seatsTotal = int(form, "seatsTotal", 180);
  const economyFare = int(form, "economyFare");
  const middleFare = int(form, "middleFare");
  const businessFare = int(form, "businessFare");
  const status = str(form, "status") || "scheduled";

  if (!code || !origin || !destination) return { error: "Code, origin and destination are required." };
  if (!(DAYS as readonly string[]).includes(dayOfWeek)) return { error: "Please choose a valid day." };
  if (!isTime(departureTime) || !isTime(arrivalTime)) return { error: "Times must be in HH:MM format." };
  if (seatsTotal < 1 || seatsTotal > 600) return { error: "Seats must be between 1 and 600." };
  if (economyFare <= 0 || middleFare <= 0 || businessFare <= 0) return { error: "All fares must be positive." };
  if (!(FLIGHT_STATUSES as readonly string[]).includes(status)) return { error: "Invalid status." };

  return {
    error: null,
    value: {
      code,
      origin,
      destination,
      dayOfWeek,
      departureTime,
      arrivalTime,
      aircraft,
      seatsTotal,
      economyFare,
      middleFare,
      businessFare,
      status,
    },
  };
}

export function GET() {
  return seeOther(BASE);
}

/** _action = create | update | status | delete */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;

  const form = await readForm(req);
  const action = str(form, "_action");
  const id = int(form, "id");

  if (action === "create" || action === "update") {
    const editId = action === "update" ? id : undefined;
    const parsed = readFlight(form);
    if (parsed.error !== null) return seeOther(withParams(BASE, { edit: editId, error: parsed.error }));
    try {
      if (action === "create") {
        await db.insert(flights).values(parsed.value);
      } else {
        await db.update(flights).set(parsed.value).where(eq(flights.id, id));
      }
    } catch {
      return seeOther(withParams(BASE, { edit: editId, error: "A flight with that code already exists." }));
    }
    return seeOther(withParams(BASE, { msg: action === "create" ? "created" : "updated" }));
  }

  if (action === "status") {
    const status = str(form, "status");
    if ((FLIGHT_STATUSES as readonly string[]).includes(status)) {
      await db.update(flights).set({ status }).where(eq(flights.id, id));
    }
    return seeOther(withParams(BASE, { msg: "updated" }));
  }

  if (action === "delete") {
    await db.delete(flights).where(eq(flights.id, id));
    return seeOther(withParams(BASE, { msg: "deleted" }));
  }

  return seeOther(withParams(BASE, { error: "Unknown action." }));
}
