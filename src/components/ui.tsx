import Link from "next/link";
import type { Flight, FoodItem } from "@/db/schema";
import { rupees, titleCase } from "@/lib/utils";

export function PlaneIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} fill="currentColor" aria-hidden="true">
      <path d="M480 192H365.7L260.6 8.1A16 16 0 0 0 246.7 0h-65.5c-10.6 0-18.3 10.2-15.4 20.4L214.4 192H112l-43.2-57.6A16 16 0 0 0 56 128H16.1c-10.4 0-18.1 9.8-15.5 19.9L32 256 .6 364.1C-2 374.2 5.7 384 16.1 384H56c5 0 9.8-2.4 12.8-6.4L112 320h102.4l-48.6 171.6c-2.9 10.2 4.8 20.4 15.4 20.4h65.5c5.7 0 11-3.1 13.9-8.1L365.7 320H480c35.4 0 96-28.7 96-64s-60.6-64-96-64z" />
    </svg>
  );
}

export function FlightCard({ flight }: { flight: Flight }) {
  const cancelled = flight.status === "cancelled";
  return (
    <article className="panel p-12 flex flex-col gap-4">
      <p className="text-lg text-navy">
        {flight.origin} <span aria-hidden="true">→</span> {flight.destination}
      </p>
      <h3 className="text-2xl font-extrabold text-navy">{flight.code}</h3>
      <p className="text-navy-soft">
        {flight.dayOfWeek} · {flight.departureTime}
      </p>
      <p className="text-sm text-muted -mt-2">
        from {rupees(flight.economyFare)} · {flight.aircraft}
      </p>
      {cancelled ? (
        <span className="badge badge-red w-fit">Cancelled</span>
      ) : (
        <Link href={`/book/${flight.id}`} className="link-accent text-lg mt-2">
          Book this flight →
        </Link>
      )}
    </article>
  );
}

export function MenuCard({ item }: { item: FoodItem }) {
  return (
    <article className="panel p-12 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-2xl font-extrabold text-navy">{item.name}</h3>
        <CategoryDot category={item.category} />
      </div>
      <p className="text-xl text-navy">{rupees(item.price)}</p>
      {item.description ? <p className="text-sm text-muted">{item.description}</p> : null}
    </article>
  );
}

export function CategoryDot({ category }: { category: string }) {
  const color =
    category === "veg"
      ? "border-green-700 text-green-700"
      : category === "non-veg"
        ? "border-red-700 text-red-700"
        : "border-navy text-navy";
  return (
    <span
      title={titleCase(category)}
      className={`shrink-0 mt-1 inline-flex items-center justify-center w-5 h-5 border ${color}`}
    >
      <span className="w-2.5 h-2.5 rounded-full bg-current" />
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "confirmed" || status === "scheduled" || status === "delivered"
      ? "badge-green"
      : status === "delayed" || status === "loaded"
        ? "badge-amber"
        : status === "cancelled" || status === "lost"
          ? "badge-red"
          : status === "checked_in"
            ? "badge-blue"
            : "badge-gray";
  return <span className={`badge ${tone}`}>{titleCase(status)}</span>;
}

export function SectionHeading({
  eyebrow,
  title,
  light = false,
}: {
  eyebrow: string;
  title: string;
  light?: boolean;
}) {
  return (
    <div className="mb-8">
      <p className={`eyebrow ${light ? "eyebrow-light" : ""}`}>{eyebrow}</p>
      <h2 className={`mt-4 text-4xl font-extrabold tracking-tight ${light ? "text-white" : "text-navy"}`}>
        {title}
      </h2>
    </div>
  );
}
