"use client";
// The BULLPRINT bull head, cropped from public/logo.svg so it can sit inside UI and animate.
export default function BullMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="252 98 168 170" aria-hidden className="bullmark">
      <defs>
        <linearGradient id="bm-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffd966" />
          <stop offset="100%" stopColor="#f5c542" />
        </linearGradient>
      </defs>
      <path fill="url(#bm-gold)" d="M258 104 C278 120 292 140 300 168 C310 160 326 158 336 166 C346 158 362 160 372 168 C380 140 394 120 414 104 C402 130 396 160 392 188 C402 214 396 244 376 254 C360 262 312 262 296 254 C276 244 270 214 280 188 C276 160 266 130 258 104 Z" />
      <circle cx="316" cy="200" r="7" fill="#07090c" />
      <circle cx="356" cy="200" r="7" fill="#07090c" />
      <ellipse cx="324" cy="236" rx="6" ry="4" fill="#07090c" />
      <ellipse cx="348" cy="236" rx="6" ry="4" fill="#07090c" />
    </svg>
  );
}
