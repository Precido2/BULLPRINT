"use client";
// The BULLPRINT bull head, taken from app/icon.svg so it can sit inside UI and animate.
export default function BullMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="84 94 344 330" aria-hidden className="bullmark">
      <defs>
        <linearGradient id="bm-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe08a" />
          <stop offset="100%" stopColor="#f0b429" />
        </linearGradient>
      </defs>
      <g fill="url(#bm-gold)">
        <path d="M256 150 C300 150 338 168 348 206 C354 236 342 268 324 300 C314 322 310 346 302 362 C294 378 274 388 256 388 C238 388 218 378 210 362 C202 346 198 322 188 300 C170 268 158 236 164 206 C174 168 212 150 256 150 Z"/>
<path d="M192 184 C148 192 104 166 90 100 C120 128 152 134 200 138 Z"/>
<path d="M320 184 C364 192 408 166 422 100 C392 128 360 134 312 138 Z"/>
<path d="M180 206 C152 202 134 212 126 230 C148 242 170 238 186 228 Z"/>
<path d="M332 206 C360 202 378 212 386 230 C364 242 342 238 326 228 Z"/>
      </g>
      <path d="M214 238 L238 246 L232 258 L212 252 Z" fill="#07090c" />
      <path d="M298 238 L274 246 L280 258 L300 252 Z" fill="#07090c" />
      <ellipse cx="256" cy="346" rx="42" ry="28" fill="#c9962a" opacity=".55" />
      <ellipse cx="240" cy="348" rx="6" ry="8" fill="#07090c" />
      <ellipse cx="272" cy="348" rx="6" ry="8" fill="#07090c" />
      <path d="M240 376 C240 412 272 412 272 376" fill="none" stroke="#2bf58a" strokeWidth="8" strokeLinecap="round" />
    </svg>
  );
}
