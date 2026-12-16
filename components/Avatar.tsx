// Trader avatar. Falls back to an initial when Centaur has no image.
export default function Avatar({ name, url, large }: { name: string; url: string | null; large?: boolean }) {
  const cls = `avatar${large ? " lg" : ""}`;
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={cls} src={url} alt="" width={large ? 64 : 36} height={large ? 64 : 36} loading="lazy" referrerPolicy="no-referrer" />;
  }
  return <span className={`${cls} avatar-fallback`} aria-hidden>{name.slice(0, 1).toUpperCase()}</span>;
}
