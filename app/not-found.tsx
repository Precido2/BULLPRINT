import Link from "next/link";
export default function NotFound() {
  return <div className="state">That page doesn&apos;t exist. <Link href="/" className="srclink">Back to the dashboard</Link>.</div>;
}
