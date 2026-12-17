import Link from "next/link";
import { db } from "@/db";
import { bookingMeals, foodItems } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { AdminNotice } from "@/components/AdminNotice";
import { CategoryDot } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { FOOD_CATEGORIES, rupees, titleCase } from "@/lib/utils";
import { asc, sum } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function AdminMenuPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; msg?: string; error?: string }>;
}) {
  await requireAdmin();
  const { edit, msg, error } = await searchParams;

  const items = await db.select().from(foodItems).orderBy(asc(foodItems.category), asc(foodItems.id));
  const ordered = await db
    .select({ foodItemId: bookingMeals.foodItemId, qty: sum(bookingMeals.quantity) })
    .from(bookingMeals)
    .groupBy(bookingMeals.foodItemId);
  const orderedFor = (id: number) => Number(ordered.find((o) => o.foodItemId === id)?.qty ?? 0);

  const editing = edit ? items.find((i) => i.id === Number(edit)) : undefined;

  return (
    <div>
      <p className="eyebrow">Food menu management</p>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">On-board menu</h1>
      <p className="mt-2 text-navy-soft">
        Items marked available appear on the public menu and can be pre-ordered by passengers.
      </p>

      <div className="mt-8">
        <AdminNotice msg={msg} error={error} />
      </div>

      <form method="post" action="/api/admin/menu" className="panel p-8" key={editing?.id ?? "new"}>
        <div className="flex items-center justify-between gap-4 mb-6">
          <h2 className="text-xl font-extrabold">{editing ? `Edit ${editing.name}` : "Add a menu item"}</h2>
          {editing ? (
            <Link href="/admin/menu" className="btn-secondary !py-2 text-sm">
              Cancel edit
            </Link>
          ) : null}
        </div>
        <input type="hidden" name="_action" value={editing ? "update" : "create"} />
        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}

        <div className="grid gap-5 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="field-label" htmlFor="name">
              Item name
            </label>
            <input id="name" name="name" className="field-input" placeholder="Veg Burger" required defaultValue={editing?.name} />
          </div>
          <div>
            <label className="field-label" htmlFor="category">
              Category
            </label>
            <select id="category" name="category" className="field-input" defaultValue={editing?.category ?? "veg"}>
              {FOOD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {titleCase(c)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="price">
              Price (₹)
            </label>
            <input
              id="price"
              name="price"
              type="number"
              min={1}
              className="field-input"
              placeholder="130"
              required
              defaultValue={editing?.price}
            />
          </div>
          <div className="md:col-span-4">
            <label className="field-label" htmlFor="description">
              Description
            </label>
            <input
              id="description"
              name="description"
              className="field-input"
              placeholder="A short, appetising description"
              defaultValue={editing?.description}
            />
          </div>
          <label className="checkbox-row md:col-span-4 font-bold">
            <input type="checkbox" name="available" defaultChecked={editing ? editing.available : true} />
            Available for ordering
          </label>
        </div>

        <SubmitButton className="btn-primary mt-6" pendingText="Saving…">
          {editing ? "Save changes →" : "Add item →"}
        </SubmitButton>
      </form>

      <section className="panel mt-8 overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Price</th>
              <th>Ordered</th>
              <th>Availability</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-muted">
                  The menu is empty – add your first item above.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="flex items-start gap-3">
                      <CategoryDot category={item.category} />
                      <div>
                        <p className="font-extrabold">{item.name}</p>
                        {item.description ? <p className="text-xs text-muted max-w-sm">{item.description}</p> : null}
                      </div>
                    </div>
                  </td>
                  <td>{titleCase(item.category)}</td>
                  <td className="font-bold">{rupees(item.price)}</td>
                  <td>{orderedFor(item.id)}</td>
                  <td>
                    <form method="post" action="/api/admin/menu" className="flex items-center gap-2">
                      <input type="hidden" name="_action" value="toggle" />
                      <input type="hidden" name="id" value={item.id} />
                      <span className={`badge ${item.available ? "badge-green" : "badge-gray"}`}>
                        {item.available ? "Available" : "Hidden"}
                      </span>
                      <button type="submit" className="btn-secondary !px-2 !py-1 text-xs">
                        {item.available ? "Hide" : "Show"}
                      </button>
                    </form>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/menu?edit=${item.id}`} className="btn-secondary !px-3 !py-1 text-xs">
                        Edit
                      </Link>
                      <form method="post" action="/api/admin/menu">
                        <input type="hidden" name="_action" value="delete" />
                        <input type="hidden" name="id" value={item.id} />
                        <button type="submit" className="btn-danger !px-3 !py-1 text-xs">
                          Delete
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
