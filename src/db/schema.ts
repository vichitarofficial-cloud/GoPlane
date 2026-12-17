import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Admin accounts (admin login)
// ---------------------------------------------------------------------------
export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 60 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Flights (flight details management)
// ---------------------------------------------------------------------------
export const flights = pgTable("flights", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 12 }).notNull().unique(), // e.g. "GP 101"
  origin: varchar("origin", { length: 80 }).notNull(),
  destination: varchar("destination", { length: 80 }).notNull(),
  dayOfWeek: varchar("day_of_week", { length: 12 }).notNull(), // Monday..Sunday
  departureTime: varchar("departure_time", { length: 5 }).notNull(), // "09:30"
  arrivalTime: varchar("arrival_time", { length: 5 }).notNull(), // "11:35"
  aircraft: varchar("aircraft", { length: 60 }).notNull().default("Airbus A320"),
  seatsTotal: integer("seats_total").notNull().default(180),
  economyFare: integer("economy_fare").notNull(), // stored in whole rupees
  middleFare: integer("middle_fare").notNull(),
  businessFare: integer("business_fare").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("scheduled"), // scheduled | delayed | cancelled
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Food menu (food menu management + user meal selection)
// ---------------------------------------------------------------------------
export const foodItems = pgTable("food_items", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description").notNull().default(""),
  category: varchar("category", { length: 20 }).notNull().default("veg"), // veg | non-veg | beverage | dessert
  price: integer("price").notNull(), // whole rupees
  available: boolean("available").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Luggage rules per travel class (luggage management)
// ---------------------------------------------------------------------------
export const luggageRules = pgTable("luggage_rules", {
  id: serial("id").primaryKey(),
  travelClass: varchar("travel_class", { length: 20 }).notNull().unique(), // economy | middle | business
  cabinKg: integer("cabin_kg").notNull(),
  checkedKg: integer("checked_kg").notNull(),
  extraFeePerKg: integer("extra_fee_per_kg").notNull(),
});

// ---------------------------------------------------------------------------
// Bookings (ticket booking)
// ---------------------------------------------------------------------------
export const bookings = pgTable("bookings", {
  id: serial("id").primaryKey(),
  pnr: varchar("pnr", { length: 10 }).notNull().unique(),
  flightId: integer("flight_id")
    .notNull()
    .references(() => flights.id, { onDelete: "cascade" }),
  passengerName: varchar("passenger_name", { length: 120 }).notNull(),
  mobile: varchar("mobile", { length: 15 }).notNull(),
  travelClass: varchar("travel_class", { length: 20 }).notNull(),
  seatNumber: varchar("seat_number", { length: 6 }).notNull(),
  fare: integer("fare").notNull(),
  luggageFee: integer("luggage_fee").notNull().default(0),
  mealTotal: integer("meal_total").notNull().default(0),
  totalAmount: integer("total_amount").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("confirmed"), // confirmed | checked_in | cancelled
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Meals chosen by a passenger for a booking
export const bookingMeals = pgTable("booking_meals", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  foodItemId: integer("food_item_id")
    .notNull()
    .references(() => foodItems.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull().default(1),
  unitPrice: integer("unit_price").notNull(),
});

// Individual checked bags attached to a booking
export const luggageItems = pgTable("luggage_items", {
  id: serial("id").primaryKey(),
  bookingId: integer("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  tagNumber: varchar("tag_number", { length: 16 }).notNull().unique(),
  weightKg: integer("weight_kg").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("checked_in"), // checked_in | loaded | delivered | lost
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Admin = typeof admins.$inferSelect;
export type Flight = typeof flights.$inferSelect;
export type FoodItem = typeof foodItems.$inferSelect;
export type LuggageRule = typeof luggageRules.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type BookingMeal = typeof bookingMeals.$inferSelect;
export type LuggageItem = typeof luggageItems.$inferSelect;
