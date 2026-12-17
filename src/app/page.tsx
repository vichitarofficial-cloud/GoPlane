import Link from "next/link";
import { db } from "@/db";
import { flights, foodItems } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { FlightCard, MenuCard, PlaneIcon, SectionHeading } from "@/components/ui";
import { asc, eq, ne } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeeded();

  const [featuredFlights, featuredFood] = await Promise.all([
    db.select().from(flights).where(ne(flights.status, "cancelled")).orderBy(asc(flights.id)).limit(3),
    db.select().from(foodItems).where(eq(foodItems.available, true)).orderBy(asc(foodItems.id)).limit(3),
  ]);

  return (
    <div className="pb-16">
      {/* Hero */}
      <section className="relative overflow-hidden bg-sky rounded-sm px-12 py-24 md:py-28">
        <div className="relative z-10 max-w-2xl">
          <p className="eyebrow">Your journey, elevated</p>
          <h1 className="mt-8 text-6xl md:text-8xl font-extrabold tracking-tight leading-[0.95] text-navy">
            Let’s go
            <br />
            <span className="display-serif text-7xl md:text-[6.5rem]">somewhere.</span>
          </h1>
          <p className="mt-8 text-xl text-navy-soft max-w-xl leading-relaxed">
            GoPlane turns a school Flight Management System into a real booking experience.
          </p>
          <Link href="/flights" className="btn-primary mt-8 text-lg">
            Explore flights →
          </Link>
        </div>
        <PlaneIcon className="absolute -right-6 bottom-6 w-64 md:w-80 text-sky-deep -rotate-[30deg] pointer-events-none" />
      </section>

      {/* Flights preview */}
      <section className="mt-24" id="flights">
        <SectionHeading eyebrow="Live inventory · Preview" title="Ready to board" />
        <div className="grid gap-6 md:grid-cols-3">
          {featuredFlights.map((flight) => (
            <FlightCard key={flight.id} flight={flight} />
          ))}
        </div>
        <div className="mt-6">
          <Link href="/flights" className="link-accent">
            See all flights →
          </Link>
        </div>
      </section>

      {/* Menu preview */}
      <section className="mt-24" id="menu">
        <SectionHeading eyebrow="On-board menu" title="A little something for the journey" />
        <div className="grid gap-6 md:grid-cols-3">
          {featuredFood.map((item) => (
            <MenuCard key={item.id} item={item} />
          ))}
        </div>
        <div className="mt-6">
          <Link href="/menu" className="link-accent">
            View full menu →
          </Link>
        </div>
      </section>

      {/* Admin CTA */}
      <section className="mt-24 bg-navy text-white px-12 py-24">
        <p className="eyebrow eyebrow-light">Admin area</p>
        <h2 className="mt-8 text-5xl md:text-7xl font-extrabold tracking-tight">Manage your airline.</h2>
        <p className="mt-6 text-xl text-white/80 max-w-3xl leading-relaxed">
          Add flights, curate the on-board menu, set luggage allowances and track every booking – all saved in
          the database.
        </p>
        <Link href="/admin" className="btn-primary mt-10 text-lg">
          Open admin console →
        </Link>
      </section>
    </div>
  );
}
