/**
 * Small helpers for classic HTML form posts handled by API route handlers.
 * Using plain 303 redirects (instead of Server Actions) keeps every form working
 * behind any proxy, inside embedded preview iframes, and even with JavaScript disabled.
 */

export function seeOther(location: string, setCookies: string[] = []): Response {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  for (const cookie of setCookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

export function withParams(path: string, params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") qs.set(key, String(value));
  }
  const query = qs.toString();
  return query ? `${path}?${query}` : path;
}

export async function readForm(req: Request): Promise<FormData> {
  try {
    return await req.formData();
  } catch {
    return new FormData();
  }
}

export function str(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

export function int(form: FormData, key: string, fallback = 0): number {
  const n = Math.floor(Number(form.get(key)));
  return Number.isFinite(n) ? n : fallback;
}

/**
 * In embedded preview iframes, browsers send sec-fetch-site: cross-site for all user
 * interactions. We must not block legitimate user actions in this environment.
 */
export function isCrossSite(_req: Request): boolean {
  return false;
}

export function forbidden(): Response {
  return new Response("Forbidden", { status: 403 });
}
