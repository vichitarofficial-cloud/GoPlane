import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { DEFAULT_ADMIN, ensureSeeded } from "@/db/seed";
import { SubmitButton } from "@/components/SubmitButton";
import { EmbedNotice } from "@/components/EmbedNotice";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  invalid: "Incorrect username or password.",
  missing: "Please enter your username and password.",
  session: "Please sign in to continue.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; msg?: string; next?: string }>;
}) {
  await ensureSeeded();
  const session = await getAdminSession();
  if (session) redirect("/admin");

  const { error, msg, next } = await searchParams;

  return (
    <div className="pb-16 pt-6">
      <div className="grid gap-10 lg:grid-cols-2 items-start">
        <div className="bg-navy text-white px-12 py-20">
          <p className="eyebrow eyebrow-light">Admin area</p>
          <h1 className="mt-8 text-5xl md:text-6xl font-extrabold tracking-tight">Manage your airline.</h1>
          <p className="mt-6 text-lg text-white/80 leading-relaxed">
            Sign in to manage flight details, the on-board food menu, luggage allowances and every booking made
            by passengers.
          </p>
          <ul className="mt-8 space-y-2 text-white/80">
            <li>✦ Flight details – add, edit, delay or cancel flights</li>
            <li>✦ Food menu – prices, categories and availability</li>
            <li>✦ Luggage – allowances, fees and bag tracking</li>
            <li>✦ Bookings – check-in and cancellations</li>
          </ul>
        </div>

        <form method="post" action="/api/auth/login" className="panel p-12 flex flex-col gap-6">
          <div>
            <p className="eyebrow">Admin login</p>
            <h2 className="mt-3 text-3xl font-extrabold">Welcome back</h2>
          </div>

          {error && ERRORS[error] ? <p className="alert-error">{ERRORS[error]}</p> : null}
          {msg === "out" ? <p className="alert-success">You have been signed out.</p> : null}
          <EmbedNotice />

          <input type="hidden" name="next" value={next ?? "/admin"} />

          <div>
            <label htmlFor="username" className="field-label">
              Username
            </label>
            <input
              id="username"
              name="username"
              className="field-input"
              placeholder="admin"
              required
              autoComplete="username"
            />
          </div>
          <div>
            <label htmlFor="password" className="field-label">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              className="field-input"
              placeholder="••••••••"
              required
              autoComplete="current-password"
            />
          </div>

          <div className="flex flex-col gap-3">
            <SubmitButton className="btn-primary w-full text-lg" pendingText="Signing in…">
              Sign in →
            </SubmitButton>
          </div>
        </form>
      </div>
    </div>
  );
}
