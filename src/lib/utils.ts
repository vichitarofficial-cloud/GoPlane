import type { Flight } from "@/db/schema";

export const TRAVEL_CLASSES = ["economy", "middle", "business"] as const;
export type TravelClass = (typeof TRAVEL_CLASSES)[number];

export const CLASS_LABEL: Record<TravelClass, string> = {
  economy: "Economy",
  middle: "Middle",
  business: "Business",
};

export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const FLIGHT_STATUSES = ["scheduled", "delayed", "cancelled"] as const;
export const BOOKING_STATUSES = ["confirmed", "checked_in", "cancelled"] as const;
export const LUGGAGE_STATUSES = ["checked_in", "loaded", "delivered", "lost"] as const;
export const FOOD_CATEGORIES = ["veg", "non-veg", "beverage", "dessert"] as const;

export function isTravelClass(value: string): value is TravelClass {
  return (TRAVEL_CLASSES as readonly string[]).includes(value);
}

/** Formats a rupee amount using Indian digit grouping, e.g. ₹5,000 / ₹1,20,000 */
export function rupees(amount: number): string {
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount);
}

export function fareFor(flight: Flight, travelClass: TravelClass): number {
  switch (travelClass) {
    case "economy":
      return flight.economyFare;
    case "middle":
      return flight.middleFare;
    case "business":
      return flight.businessFare;
  }
}

export function titleCase(value: string): string {
  return value
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomCode(length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

export function generatePnr(): string {
  return "GP" + randomCode(6);
}

export function generateTagNumber(): string {
  return "BAG" + randomCode(7);
}

/**
 * Simple deterministic seat assignment: business sits in rows 1-3,
 * middle in rows 4-8, economy from row 9 onwards. Six seats per row (A-F).
 */
export function assignSeat(travelClass: TravelClass, alreadyBookedInClass: number): string {
  const baseRow = travelClass === "business" ? 1 : travelClass === "middle" ? 4 : 9;
  const row = baseRow + Math.floor(alreadyBookedInClass / 6);
  const letter = "ABCDEF"[alreadyBookedInClass % 6];
  return `${row}${letter}`;
}

export function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
