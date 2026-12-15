// Trader avatar. Falls back to an initial when Centaur has no image.
export default function Avatar({ name, url }: { name: string; url: string | null }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="avatar" src={url} alt="" width={34} height={34} loading="lazy" referrerPolicy="no-referrer" />;
  }
  return <span className="avatar avatar-fallback" aria-hidden>{name.slice(0, 1).toUpperCase()}</span>;
}
