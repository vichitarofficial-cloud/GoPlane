import { db } from "@/db";
import { admins } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { createSessionToken, sessionCookieHeaders, verifyPassword } from "@/lib/auth";
import { forbidden, isCrossSite, readForm, seeOther, str } from "@/lib/http";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  return seeOther("/admin/login");
}

export async function POST(req: Request) {
  await ensureSeeded();

  const form = await readForm(req);
  const username = str(form, "username").toLowerCase();
  const password = String(form.get("password") ?? "");
  const next = str(form, "next");
  const target = next.startsWith("/admin") && !next.startsWith("/admin/login") ? next : "/admin";

  if (!username || !password) return seeOther("/admin/login?error=missing");

  const [admin] = await db.select().from(admins).where(eq(admins.username, username)).limit(1);
  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return seeOther("/admin/login?error=invalid");
  }

  // Update lastLoginAt in DB so that even if third-party cookies are blocked by the browser in iframes,
  // the user is immediately recognized as authenticated
  await db
    .update(admins)
    .set({ lastLoginAt: new Date() })
    .where(eq(admins.id, admin.id));

  const token = createSessionToken({ id: admin.id, username: admin.username, name: admin.displayName });
  return seeOther(target, sessionCookieHeaders(token));
}
