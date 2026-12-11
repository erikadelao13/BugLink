import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Report not found</h1>
      <p className="mt-2 text-muted">This link does not match any bug report.</p>
      <Link href="/" className="mt-6 font-medium text-accent underline-offset-4 hover:underline">
        Upload screenshots
      </Link>
    </>
  );
}
