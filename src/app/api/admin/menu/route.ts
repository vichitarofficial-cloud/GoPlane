import { db } from "@/db";
import { foodItems } from "@/db/schema";
import { adminGuard } from "@/lib/auth";
import { int, readForm, seeOther, str, withParams } from "@/lib/http";
import { FOOD_CATEGORIES } from "@/lib/utils";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const BASE = "/admin/menu";

type Parsed = { error: string; value?: undefined } | { error: null; value: typeof foodItems.$inferInsert };

function readFood(form: FormData): Parsed {
  const name = str(form, "name");
  const description = str(form, "description");
  const category = str(form, "category") || "veg";
  const price = int(form, "price");
  const available = form.get("available") === "on";
  if (!name) return { error: "Item name is required." };
  if (price <= 0) return { error: "Price must be a positive amount." };
  if (!(FOOD_CATEGORIES as readonly string[]).includes(category)) return { error: "Invalid category." };
  return { error: null, value: { name, description, category, price, available } };
}

export function GET() {
  return seeOther(BASE);
}

/** _action = create | update | toggle | delete */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;

  const form = await readForm(req);
  const action = str(form, "_action");
  const id = int(form, "id");

  if (action === "create" || action === "update") {
    const editId = action === "update" ? id : undefined;
    const parsed = readFood(form);
    if (parsed.error !== null) return seeOther(withParams(BASE, { edit: editId, error: parsed.error }));
    if (action === "create") {
      await db.insert(foodItems).values(parsed.value);
    } else {
      await db.update(foodItems).set(parsed.value).where(eq(foodItems.id, id));
    }
    return seeOther(withParams(BASE, { msg: action === "create" ? "created" : "updated" }));
  }

  if (action === "toggle") {
    const [item] = await db.select().from(foodItems).where(eq(foodItems.id, id)).limit(1);
    if (item) await db.update(foodItems).set({ available: !item.available }).where(eq(foodItems.id, id));
    return seeOther(withParams(BASE, { msg: "updated" }));
  }

  if (action === "delete") {
    await db.delete(foodItems).where(eq(foodItems.id, id));
    return seeOther(withParams(BASE, { msg: "deleted" }));
  }

  return seeOther(withParams(BASE, { error: "Unknown action." }));
}
