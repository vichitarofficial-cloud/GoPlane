"use client";

import { useEffect, useState } from "react";

/**
 * Shown only when the app is running inside an <iframe> (e.g. an embedded preview).
 * Some browsers (notably Safari) refuse all cookies in that context, which would
 * make the admin login impossible – opening the app in its own tab always works.
 */
export function EmbedNotice() {
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    let embedded = false;
    try {
      embedded = window.self !== window.top;
    } catch {
      embedded = true;
    }
    if (embedded) setHref(window.location.href);
  }, []);

  if (!href) return null;

  return (
    <p className="alert-success text-xs">
      ✓ Preview mode: Full database-backed authentication is active. Both the &quot;Sign in&quot; button and the 1-Click button work directly inside this preview window.
    </p>
  );
}
