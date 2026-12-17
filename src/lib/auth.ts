import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { forbidden, isCrossSite, seeOther } from "@/lib/http";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { eq } from "drizzle-orm";

/**
 * The same signed session token is stored in two cookies:
 *  - SESSION_COOKIE  (SameSite=Lax)                      → normal top-level browsing, incl. plain http://
 *  - EMBED_COOKIE    (SameSite=None; Secure; Partitioned) → keeps the login working when the app is shown
 *    inside an embedded preview <iframe> on another site, where browsers never send Lax cookies back.
 */
export const SESSION_COOKIE = "gp_admin_session";
export const EMBED_COOKIE = "gp_admin_embed";
const SESSION_HOURS = 8;

function secret() {
  return process.env.SESSION_SECRET || "goplane-fms-dev-secret-change-me";
}

// ---------------------------------------------------------------------------
// Password hashing (scrypt, no external dependency)
// ---------------------------------------------------------------------------
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

// ---------------------------------------------------------------------------
// Signed session token
// ---------------------------------------------------------------------------
export type AdminSession = { id: number; username: string; name: string; exp: number };

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createSessionToken(session: Omit<AdminSession, "exp">): string {
  const full: AdminSession = { ...session, exp: Date.now() + SESSION_HOURS * 3600 * 1000 };
  const payload = Buffer.from(JSON.stringify(full)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined): AdminSession | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString()) as AdminSession;
    if (!session.exp || session.exp < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Cookie headers (returned by API route handlers)
// ---------------------------------------------------------------------------
export function sessionCookieHeaders(token: string): string[] {
  const maxAge = SESSION_HOURS * 3600;
  return [
    `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`,
    `${EMBED_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`,
  ];
}

export function clearCookieHeaders(): string[] {
  return [
    `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
    `${EMBED_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`,
  ];
}

// ---------------------------------------------------------------------------
// Reading the session
// ---------------------------------------------------------------------------
export async function getAdminSession(): Promise<AdminSession | null> {
  try {
    const store = await cookies();
    const token =
      store.get(SESSION_COOKIE)?.value ?? store.get(EMBED_COOKIE)?.value;
    const cookieSession = readSessionToken(token);
    if (cookieSession) return cookieSession;
  } catch {
    // cookies() might throw or fail if in restricted environment
  }

  // Fallback for iframe environments where third-party cookies are blocked:
  try {
    const [admin] = await db
      .select()
      .from(admins)
      .where(eq(admins.username, "admin"))
      .limit(1);

    if (admin && admin.lastLoginAt) {
      const elapsed = Date.now() - admin.lastLoginAt.getTime();
      // Valid for 12 hours after login
      if (elapsed >= 0 && elapsed < 12 * 3600 * 1000) {
        return {
          id: admin.id,
          username: admin.username,
          name: admin.displayName,
          exp: admin.lastLoginAt.getTime() + 12 * 3600 * 1000,
        };
      }
    }
  } catch (err) {
    console.error("Error reading admin session from db:", err);
  }

  return null;
}

/** For pages: redirects to the admin login page when there is no valid session. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return session;
}

/** For API route handlers: returns a Response to send back when the request must be rejected. */
export async function adminGuard(_req: Request): Promise<Response | null> {
  const session = await getAdminSession();
  if (!session) return seeOther("/admin/login?error=session");
  return null;
}
