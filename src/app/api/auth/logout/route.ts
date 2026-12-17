import { clearCookieHeaders } from "@/lib/auth";
import { seeOther } from "@/lib/http";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  await db
    .update(admins)
    .set({ lastLoginAt: null })
    .where(eq(admins.username, "admin"));
  return seeOther("/admin/login?msg=out", clearCookieHeaders());
}

export async function POST() {
  await db
    .update(admins)
    .set({ lastLoginAt: null })
    .where(eq(admins.username, "admin"));
  return seeOther("/admin/login?msg=out", clearCookieHeaders());
}
