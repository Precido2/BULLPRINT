"use client";
import { useEffect, useRef } from "react";

// Rotating dot globe on a 2D canvas: no libraries, capped frame rate, paused in background tabs.
export default function Globe() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, g = c?.getContext("2d");
    if (!c || !g) return;
    const small = window.innerWidth < 820;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const N = small ? 420 : 900;
    const pts = Array.from({ length: N }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
    let w = 0, h = 0, raf = 0, last = 0, angle = 0;
    const draw = () => {
      const R = Math.min(w, h) * (small ? 0.55 : 0.46), cx = w * (small ? 0.75 : 0.72), cy = h * 0.55;
      const rgb = document.documentElement.dataset.theme === "light" ? "20,20,24" : "255,255,255";
      const sin = Math.sin(angle), cos = Math.cos(angle);
      g.clearRect(0, 0, w, h);
      for (const [x, y, z] of pts) {
        const rx = x * cos + z * sin, rz = z * cos - x * sin;
        g.fillStyle = `rgba(${rgb},${0.07 + (rz + 1) * 0.14})`;
        g.fillRect(cx + rx * R, cy + (y * 0.94 + rz * 0.34) * R, 2, 2);
      }
      // Two tilted orbits with a moving marker.
      for (const [k, tilt, speed] of [[1.22, 0.32, 2.2], [1.4, -0.5, -1.4]]) {
        g.strokeStyle = `rgba(${rgb},.09)`;
        g.beginPath(); g.ellipse(cx, cy, R * k, R * k * 0.28, tilt, 0, Math.PI * 2); g.stroke();
        const t = angle * speed * 2, ex = Math.cos(t) * R * k, ey = Math.sin(t) * R * k * 0.28;
        g.fillStyle = `rgba(${rgb},.6)`;
        g.fillRect(cx + ex * Math.cos(tilt) - ey * Math.sin(tilt) - 2, cy + ex * Math.sin(tilt) + ey * Math.cos(tilt) - 2, 4, 4);
      }
    };
    const size = () => { w = c.width = c.clientWidth; h = c.height = c.clientHeight; draw(); };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = now - last;
      if (dt < (small ? 40 : 32)) return;
      last = now; angle += Math.min(dt, 100) * 0.00012; draw();
    };
    size();
    window.addEventListener("resize", size);
    const watch = new MutationObserver(draw);
    watch.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    if (!still) raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); window.removeEventListener("resize", size); };
  }, []);
  return <canvas ref={ref} className="globe" aria-hidden />;
}
