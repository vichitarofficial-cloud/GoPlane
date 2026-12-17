"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Submit button for classic HTML forms. Shows a pending label once the form is
 * actually being submitted (works with or without JavaScript enabled).
 */
export function SubmitButton({
  children,
  pendingText = "Please wait…",
  className = "btn-primary",
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    // Flip to pending *after* the browser has started the submission.
    const onSubmit = () => setTimeout(() => setPending(true), 0);
    const onPageShow = () => setPending(false); // restored from back/forward cache
    form.addEventListener("submit", onSubmit);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      form.removeEventListener("submit", onSubmit);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  return (
    <button ref={ref} type="submit" className={className} aria-busy={pending} disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
