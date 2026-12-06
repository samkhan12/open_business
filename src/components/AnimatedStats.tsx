import React, { useEffect, useRef, useState } from 'react';

type Stat = { to: number; decimals: number; suffix: string; label: string };

const STATS: Stat[] = [
  { to: 25000, decimals: 0, suffix: '+', label: 'Bespoke Outfits Crafted' },
  { to: 98, decimals: 0, suffix: '%', label: 'First-Time Fit Accuracy' },
  { to: 22000, decimals: 0, suffix: '+', label: 'Premium Fabric Swatches' },
  { to: 98.5, decimals: 1, suffix: '%', label: 'On-Time Event Delivery' },
];

const DURATION_MS = 2200;
const STAGGER_MS = 220;

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

function format(value: number, decimals: number) {
  return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function StatItem({ stat, index, active }: { stat: Stat; index: number; active: boolean }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!active) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setValue(stat.to);
      return;
    }
    let raf = 0;
    const startAt = performance.now() + index * STAGGER_MS;
    const tick = (now: number) => {
      const t = Math.max(0, (now - startAt) / DURATION_MS);
      setValue(stat.to * easeOutExpo(t));
      if (t < 1) raf = requestAnimationFrame(tick);
      else setValue(stat.to);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, index, stat.to]);

  return (
    <div
      className={`stat-item relative text-center ${active ? 'is-visible' : ''}`}
      style={{ animationDelay: `${index * STAGGER_MS}ms` }}
    >
      {/* soft golden glow behind the number */}
      <span
        aria-hidden="true"
        className="stat-glow pointer-events-none absolute left-1/2 top-2 h-16 w-40 -translate-x-1/2 rounded-full bg-[#C5A572]/30 blur-2xl"
      />
      {/* twinkling sparkles */}
      {[
        'left-[12%] top-0',
        'right-[10%] top-3',
        'left-[28%] top-12',
      ].map((pos, i) => (
        <svg
          key={pos}
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={`stat-spark pointer-events-none absolute h-3 w-3 text-[#E5C99B] ${pos}`}
          style={{ animationDelay: `${i * 0.8 + index * 0.3}s` }}
          fill="currentColor"
        >
          <path d="M12 0l2.4 9.6L24 12l-9.6 2.4L12 24l-2.4-9.6L0 12l9.6-2.4z" />
        </svg>
      ))}

      <div className="relative">
        <div
          className="stat-number font-display text-4xl font-bold tabular-nums sm:text-5xl lg:text-6xl"
          aria-hidden="true"
        >
          {format(value, stat.decimals)}
          {stat.suffix}
        </div>
        <p className="sr-only">
          {format(stat.to, stat.decimals)}
          {stat.suffix} {stat.label}
        </p>
        <p
          aria-hidden="true"
          className="mt-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#F5F3F0]/90 sm:text-sm"
        >
          {stat.label}
        </p>
      </div>
    </div>
  );
}

/** Count-up numbers that animate once when scrolled into view. */
export function AnimatedStats() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setActive(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setActive(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
      {STATS.map((s, i) => (
        <StatItem key={s.label} stat={s} index={i} active={active} />
      ))}
    </div>
  );
}
