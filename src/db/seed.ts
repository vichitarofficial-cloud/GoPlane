import { db } from "@/db";
import { admins, flights, foodItems, luggageRules } from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { count } from "drizzle-orm";
export const DEFAULT_ADMIN = { username: "physics", password: "maths" };


const globalForSeed = globalThis as typeof globalThis & { __goplaneSeeded?: boolean };

/**
 * Seeds the database with starter data the first time the app runs.
 * Safe to call on every request – it only inserts rows into empty tables.
 */
export async function ensureSeeded() {
  if (globalForSeed.__goplaneSeeded) return;

  const [adminCount] = await db.select({ value: count() }).from(admins);
  if (adminCount.value === 0) {
    await db.insert(admins).values({
      username: DEFAULT_ADMIN.username,
      passwordHash: hashPassword(DEFAULT_ADMIN.password),
      displayName: "GoPlane Administrator",
    });
  }

  const [flightCount] = await db.select({ value: count() }).from(flights);
  if (flightCount.value === 0) {
    await db.insert(flights).values([
      {
        code: "GP 101",
        origin: "Delhi",
        destination: "Mumbai",
        dayOfWeek: "Monday",
        departureTime: "09:30",
        arrivalTime: "11:40",
        aircraft: "Airbus A320neo",
        seatsTotal: 180,
        economyFare: 5000,
        middleFare: 7200,
        businessFare: 9500,
      },
      {
        code: "GP 202",
        origin: "Bengaluru",
        destination: "Delhi",
        dayOfWeek: "Tuesday",
        departureTime: "13:15",
        arrivalTime: "16:05",
        aircraft: "Boeing 737 MAX",
        seatsTotal: 174,
        economyFare: 6200,
        middleFare: 8400,
        businessFare: 11800,
      },
      {
        code: "GP 309",
        origin: "Mumbai",
        destination: "Kolkata",
        dayOfWeek: "Friday",
        departureTime: "18:40",
        arrivalTime: "21:25",
        aircraft: "Airbus A321",
        seatsTotal: 220,
        economyFare: 5800,
        middleFare: 7900,
        businessFare: 10600,
      },
      {
        code: "GP 415",
        origin: "Chennai",
        destination: "Hyderabad",
        dayOfWeek: "Wednesday",
        departureTime: "07:10",
        arrivalTime: "08:25",
        aircraft: "ATR 72-600",
        seatsTotal: 72,
        economyFare: 3200,
        middleFare: 4300,
        businessFare: 5900,
      },
      {
        code: "GP 520",
        origin: "Kolkata",
        destination: "Bengaluru",
        dayOfWeek: "Saturday",
        departureTime: "16:05",
        arrivalTime: "18:45",
        aircraft: "Airbus A320",
        seatsTotal: 180,
        economyFare: 6600,
        middleFare: 8900,
        businessFare: 12400,
      },
      {
        code: "GP 618",
        origin: "Hyderabad",
        destination: "Delhi",
        dayOfWeek: "Sunday",
        departureTime: "11:20",
        arrivalTime: "13:35",
        aircraft: "Boeing 737-800",
        seatsTotal: 168,
        economyFare: 5400,
        middleFare: 7500,
        businessFare: 9900,
      },
    ]);
  }

  const [foodCount] = await db.select({ value: count() }).from(foodItems);
  if (foodCount.value === 0) {
    await db.insert(foodItems).values([
      {
        name: "Veg Burger",
        description: "Crispy potato patty, lettuce and house sauce in a toasted bun.",
        category: "veg",
        price: 130,
      },
      {
        name: "Chicken Biryani",
        description: "Fragrant basmati rice slow-cooked with spiced chicken and raita.",
        category: "non-veg",
        price: 300,
      },
      {
        name: "Coffee",
        description: "Freshly brewed filter coffee, served hot.",
        category: "beverage",
        price: 70,
      },
      {
        name: "Paneer Tikka Wrap",
        description: "Smoky paneer tikka with mint chutney in a soft roti wrap.",
        category: "veg",
        price: 180,
      },
      {
        name: "Masala Chai",
        description: "Classic Indian spiced tea with ginger and cardamom.",
        category: "beverage",
        price: 50,
      },
      {
        name: "Gulab Jamun",
        description: "Two warm gulab jamuns soaked in rose-cardamom syrup.",
        category: "dessert",
        price: 90,
      },
    ]);
  }

  const [ruleCount] = await db.select({ value: count() }).from(luggageRules);
  if (ruleCount.value === 0) {
    await db.insert(luggageRules).values([
      { travelClass: "economy", cabinKg: 7, checkedKg: 15, extraFeePerKg: 500 },
      { travelClass: "middle", cabinKg: 7, checkedKg: 25, extraFeePerKg: 400 },
      { travelClass: "business", cabinKg: 10, checkedKg: 35, extraFeePerKg: 300 },
    ]);
  }

  globalForSeed.__goplaneSeeded = true;
}
