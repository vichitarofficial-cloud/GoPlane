import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-24 max-w-2xl">
      <p className="eyebrow">Lost in transit</p>
      <h1 className="mt-6 text-6xl font-extrabold tracking-tight">
        Nothing to see <span className="display-serif">here.</span>
      </h1>
      <p className="mt-6 text-navy-soft text-lg">
        The page, flight or booking you were looking for could not be found.
      </p>
      <Link href="/" className="btn-primary mt-8">
        Back to GoPlane →
      </Link>
    </div>
  );
}
