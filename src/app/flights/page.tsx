import { db } from "@/db";
import { flights } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { FlightCard, SectionHeading } from "@/components/ui";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function FlightsPage() {
  await ensureSeeded();
  const allFlights = await db.select().from(flights).orderBy(asc(flights.id));

  return (
    <div className="pb-16 pt-6">
      <SectionHeading eyebrow="Live inventory · All routes" title="Choose your flight" />
      {allFlights.length === 0 ? (
        <p className="panel p-10 text-muted">No flights scheduled yet. Check back soon.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {allFlights.map((flight) => (
            <FlightCard key={flight.id} flight={flight} />
          ))}
        </div>
      )}
    </div>
  );
}
