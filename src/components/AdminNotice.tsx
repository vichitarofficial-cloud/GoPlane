const MESSAGES: Record<string, string> = {
  created: "Saved successfully.",
  updated: "Changes saved.",
  deleted: "Removed.",
  rules: "Luggage allowances updated.",
  bag: "Bag added to the booking.",
};

export function AdminNotice({ msg, error }: { msg?: string; error?: string }) {
  if (error) return <p className="alert-error mb-6">{error}</p>;
  if (msg && MESSAGES[msg]) return <p className="alert-success mb-6">{MESSAGES[msg]}</p>;
  return null;
}
