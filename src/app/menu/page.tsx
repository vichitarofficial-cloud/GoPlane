import { db } from "@/db";
import { foodItems } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { MenuCard, SectionHeading } from "@/components/ui";
import { asc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  await ensureSeeded();
  const items = await db
    .select()
    .from(foodItems)
    .where(eq(foodItems.available, true))
    .orderBy(asc(foodItems.category), asc(foodItems.id));

  return (
    <div className="pb-16 pt-6">
      <SectionHeading eyebrow="On-board menu" title="A little something for the journey" />
      <p className="-mt-4 mb-8 text-navy-soft max-w-2xl">
        Pre-order your meals while booking, or add them later from your ticket page. Everything is freshly
        prepared and served at your seat.
      </p>
      {items.length === 0 ? (
        <p className="panel p-10 text-muted">The menu is being updated. Please check back soon.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <MenuCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
