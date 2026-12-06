import React, { useCallback, useEffect, useRef, useState } from 'react';

/**
 * "Our story" banner: the Lucknow Imambara line drawing, shown large, with the headline,
 * paragraph and animated numbers laid directly over it.
 *
 *  - The drawing assembles out of gold dust when it scrolls into view and the numbers count up.
 *  - Move the cursor over the drawing to scatter the gold; press and hold to swirl it in (touch works too).
 *  - The Snap button turns the drawing and the text to dust; click again to restore.
 *  - Its top fades in from the hero's colour, so no edge is visible between the two sections.
 *  - If the canvas can't be used (blocked, or the image fails), the plain drawing is shown instead.
 */

const IMAGE_SRC = '/assets/imambara-story.png'; // public/assets/imambara-story.png (line art, no text)
const IMAGE_ALT = 'Gold line drawing of the Bara Imambara in Lucknow';

const HEADLINE = 'A family of tailors, generation after generation';

const STATS = [
  { to: 20000, decimals: 0, suffix: '+', label: 'Bespoke outfits crafted' },
  { to: 98, decimals: 0, suffix: '%', label: 'First-time fit accuracy' },
  { to: 2200, decimals: 0, suffix: '+', label: 'Premium fabric swatches' },
  { to: 98.5, decimals: 1, suffix: '%', label: 'On-time event delivery' },
];

type Mode = 'idle' | 'in' | 'snapped';
type Engine = { to: (target: number, durationMs: number) => void };

const delay = (s: number) => ({ '--d': `${s.toFixed(2)}s` }) as React.CSSProperties;
const fmt = (n: number, d: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts from 0 to `to` every time `runId` changes (runId 0 = not started). */
function CountUp({ to, decimals, suffix, runId, startDelayMs }: {
  to: number; decimals: number; suffix: string; runId: number; startDelayMs: number;
}) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (runId === 0) { setValue(0); return; }
    if (prefersReducedMotion()) { setValue(to); return; }
    let raf = 0;
    const t0 = performance.now() + startDelayMs;
    const tick = (now: number) => {
      const p = Math.min(Math.max((now - t0) / 2400, 0), 1);
      setValue(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setValue(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [runId, to, startDelayMs]);

  return <>{fmt(value, decimals)}{suffix}</>;
}

export function ImambaraBanner() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);

  const [mode, setMode] = useState<Mode>('idle');
  const [runId, setRunId] = useState(0);
  const [ready, setReady] = useState(false);       // dust particles built
  const [fallback, setFallback] = useState(false); // show the plain image instead

  /* ---------- dust engine: turns the gold lines of the drawing into particles ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !stage || !ctx) { setFallback(true); return; }

    let raf = 0;
    let phase = 0; // 0 = dust, 1 = drawing
    let anim: { from: number; to: number; t0: number; dur: number } | null = null;
    let energy = false;
    let N = 0, W = 0, H = 0, sc = 1;
    let hx = new Uint16Array(0), hy = new Uint16Array(0);
    let dx = new Float32Array(0), dy = new Float32Array(0), dl = new Float32Array(0);
    let ox = new Float32Array(0), oy = new Float32Array(0), vx = new Float32Array(0), vy = new Float32Array(0), ks = new Float32Array(0);
    let cr = new Uint8Array(0), cg = new Uint8Array(0), cb = new Uint8Array(0), ca = new Uint8Array(0);
    let imageData: ImageData | null = null;
    let buf: Uint8ClampedArray | null = null;
    let resizeTimer = 0;
    const ptr = { x: -9999, y: -9999, inside: false, down: false };
    const reduce = prefersReducedMotion();
    const img = new Image();

    const draw = () => {
      if (!buf || !imageData) return;
      buf.fill(0);
      const S = 1.25;
      for (let i = 0; i < N; i++) {
        let u = phase * (1 + S) - dl[i] * S;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        if (u === 0) continue;
        const e = u * u * (3 - 2 * u);
        const inv = 1 - e;
        const x = (hx[i] + dx[i] * inv + ox[i]) | 0;
        const y = (hy[i] + dy[i] * inv + oy[i]) | 0;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const p = (y * W + x) * 4;
        buf[p] = cr[i]; buf[p + 1] = cg[i]; buf[p + 2] = cb[i]; buf[p + 3] = ca[i] * e;
      }
      ctx.putImageData(imageData, 0, 0);
    };

    /* pointer physics: the cursor scatters the gold, press-and-hold swirls it in */
    const physics = (): boolean => {
      const on = ptr.inside && phase > 0.9 && !reduce;
      if (!on && !energy) return false;
      const R = 120 * sc, R2 = R * R, down = ptr.down;
      let moving = false;
      for (let i = 0; i < N; i++) {
        let ax = -ox[i] * ks[i], ay = -oy[i] * ks[i];
        if (on) {
          const px = hx[i] + ox[i] - ptr.x, py = hy[i] + oy[i] - ptr.y, d2 = px * px + py * py;
          if (d2 < R2 && d2 > 0.01) {
            const d = Math.sqrt(d2), f = 1 - d / R, nx = px / d, ny = py / d;
            if (down) { const g = f * 1.5 * sc; ax += -nx * g - ny * f * 1.1 * sc; ay += -ny * g + nx * f * 1.1 * sc; }
            else { const g = f * f * 3.6 * sc; ax += nx * g; ay += ny * g; }
          }
        }
        const nvx = (vx[i] + ax) * 0.88, nvy = (vy[i] + ay) * 0.88;
        vx[i] = nvx; vy[i] = nvy; ox[i] += nvx; oy[i] += nvy;
        if (Math.abs(ox[i]) + Math.abs(oy[i]) + Math.abs(nvx) + Math.abs(nvy) > 0.08) moving = true;
      }
      energy = moving;
      return moving;
    };

    const frame = (now: number) => {
      raf = 0;
      if (anim) {
        const p = Math.min(Math.max((now - anim.t0) / anim.dur, 0), 1);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        phase = anim.from + (anim.to - anim.from) * e;
        if (p >= 1) anim = null;
      }
      const moving = physics();
      draw();
      if (anim || moving || (ptr.inside && phase > 0.9 && !reduce)) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.getBoundingClientRect().width || 1200;
      W = Math.min(Math.round(cssW * dpr), 2000);
      H = Math.round((W * img.naturalHeight) / img.naturalWidth);
      canvas.width = W;
      canvas.height = H;

      const off = document.createElement('canvas');
      off.width = W; off.height = H;
      const o = off.getContext('2d', { willReadFrequently: true });
      if (!o) { setFallback(true); return; }
      o.drawImage(img, 0, 0, W, H);

      let d: Uint8ClampedArray;
      try { d = o.getImageData(0, 0, W, H).data; }
      catch { setFallback(true); return; }

      let count = 0;
      for (let i = 0; i < W * H; i++) if (Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 52) count++;
      N = count;
      hx = new Uint16Array(N); hy = new Uint16Array(N);
      dx = new Float32Array(N); dy = new Float32Array(N); dl = new Float32Array(N);
      ox = new Float32Array(N); oy = new Float32Array(N); vx = new Float32Array(N); vy = new Float32Array(N);
      ks = new Float32Array(N);
      cr = new Uint8Array(N); cg = new Uint8Array(N); cb = new Uint8Array(N); ca = new Uint8Array(N);

      sc = W / 1376;
      let k = 0;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const m = Math.max(r, g, b);
          if (m <= 52) continue;                         // the dark background stays transparent
          const f = 255 / m;
          hx[k] = x; hy[k] = y;
          cr[k] = Math.min(255, r * f); cg[k] = Math.min(255, g * f); cb[k] = Math.min(255, b * f);
          ca[k] = Math.round(Math.min(1, (m - 40) / 150) * 255);
          dx[k] = (50 + Math.random() * 230) * sc;       // wind blows right and up
          dy[k] = (-20 - Math.random() * 190 + (Math.random() - 0.5) * 60) * sc;
          dl[k] = Math.min(1, (x / W) * 0.82 + Math.random() * 0.18); // sweeps left to right
          ks[k] = 0.035 + Math.random() * 0.03;          // each grain springs back at its own pace
          k++;
        }
      }
      const created = ctx.createImageData(W, H);
      imageData = created;
      buf = created.data;
      draw();
      setReady(true);
    };

    engineRef.current = {
      to(target, durationMs) {
        if (reduce) { phase = target; draw(); return; }
        anim = { from: phase, to: target, t0: performance.now(), dur: durationMs };
        kick();
      },
    };

    const setPtr = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      ptr.x = (e.clientX - r.left) * (W / r.width);
      ptr.y = (e.clientY - r.top) * (H / r.height);
    };
    const onMove = (e: PointerEvent) => { ptr.inside = true; setPtr(e); kick(); };
    const onDown = (e: PointerEvent) => { ptr.inside = true; ptr.down = true; setPtr(e); kick(); };
    const onUp = () => { ptr.down = false; kick(); };
    const onLeave = () => { ptr.inside = false; ptr.down = false; kick(); };
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointerleave', onLeave);
    stage.addEventListener('pointercancel', onLeave);
    window.addEventListener('pointerup', onUp);

    img.onload = build;
    img.onerror = () => setFallback(true);
    img.src = IMAGE_SRC;

    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { if (img.complete && img.naturalWidth) build(); }, 200);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointerleave', onLeave);
      stage.removeEventListener('pointercancel', onLeave);
      engineRef.current = null;
    };
  }, []);

  /* ---------- start when scrolled into view ---------- */
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { setMode('in'); setRunId((n) => n + 1); return; }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setMode((m) => (m === 'idle' ? 'in' : m));
          setRunId((n) => (n === 0 ? 1 : n));
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* ---------- drive the dust from the mode ---------- */
  useEffect(() => {
    if (!ready || fallback || mode === 'idle') return;
    engineRef.current?.to(mode === 'in' ? 1 : 0, mode === 'in' ? 3400 : 2600);
  }, [mode, ready, fallback]);

  const toggle = useCallback(() => {
    if (mode === 'in') {
      setMode('snapped');
    } else if (mode === 'snapped') {
      setMode('in');
      setRunId((n) => n + 1); // count the numbers up again
    }
  }, [mode]);

  const words = HEADLINE.split(' ');
  const rootClass = `story-root ${mode !== 'idle' ? 'story-in' : ''} ${mode === 'snapped' ? 'story-snapped' : ''}`;

  return (
    <section
      ref={sectionRef}
      id="our-story"
      aria-labelledby="our-story-title"
      className={`${rootClass} relative isolate overflow-hidden pb-12 pt-16 text-[#F5F3F0] lg:pb-16 lg:pt-24`}
      // top fades in from the hero's colour (#111914), so the two sections read as one scene
      style={{ background: 'linear-gradient(to bottom, #111914 0, #1B271F 260px, #1B271F 100%)' }}
    >
      {/* warm glow behind the building */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] -z-10 h-[60%] w-[min(1100px,110vw)] -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,rgba(197,165,114,0.16),transparent_68%)]"
      />

      <header className="relative z-10 mx-auto max-w-[1100px] px-6 text-center">
        <p className="story-fade text-xs font-medium uppercase tracking-[0.2em] text-[#C5A572] sm:text-sm" style={delay(0.1)}>
          Our story · Since 1960
        </p>
        <h2
          id="our-story-title"
          aria-label={HEADLINE}
          className="font-display mt-4 text-[2.1rem] font-medium leading-[1.08] text-[#C9A35E] sm:text-5xl lg:text-[4.4rem]"
        >
          {words.map((w, i) => (
            <React.Fragment key={`${w}-${i}`}>
              <span aria-hidden="true" className="story-word" style={delay(0.15 + i * 0.09)}>{w}</span>{' '}
            </React.Fragment>
          ))}
        </h2>
        <p className="story-fade mx-auto mt-5 max-w-[46em] text-[15px] font-light leading-relaxed sm:text-lg" style={delay(0.9)}>
          Idrisian Bros has been providing cloth and custom tailoring since 1960. Our craft is older than our shop:
          it is a trade that has been in our family for generations.
        </p>
      </header>

      {/* the drawing: wider than the page column, rises behind the paragraph, dissolves into the numbers */}
      <div
        ref={stageRef}
        className="relative z-[1] -mt-4 cursor-crosshair touch-pan-y select-none overflow-hidden sm:-mt-8 lg:-mt-16"
      >
        {fallback ? (
          <img src={IMAGE_SRC} alt={IMAGE_ALT} className="story-canvas story-mask block h-auto" />
        ) : (
          <canvas ref={canvasRef} role="img" aria-label={IMAGE_ALT} className="story-canvas story-mask block h-auto" />
        )}
      </div>

      <div className="pointer-events-none relative z-10 mx-auto -mt-10 grid max-w-[1280px] grid-cols-2 gap-x-4 gap-y-9 px-6 text-center sm:-mt-16 lg:-mt-28 lg:grid-cols-4 lg:gap-6 lg:px-8">
        {STATS.map((s, i) => (
          <div key={s.label} className="story-fade" style={delay(0.9 + i * 0.18)}>
            <div className="font-display text-4xl font-semibold tabular-nums text-[#F5F3F0] sm:text-5xl lg:text-6xl" aria-hidden="true">
              <CountUp to={s.to} decimals={s.decimals} suffix={s.suffix} runId={runId} startDelayMs={900 + i * 180} />
            </div>
            <p className="sr-only">{fmt(s.to, s.decimals)}{s.suffix} {s.label}</p>
            <p aria-hidden="true" className="mt-2 text-[11px] font-normal uppercase tracking-[0.12em] text-[#F5F3F0]/90 sm:text-sm">
              {s.label}
            </p>
          </div>
        ))}
      </div>

      <p className="story-fade relative z-10 mx-auto mt-8 max-w-md px-6 text-center text-[13px] font-light tracking-wide text-[#F5F3F0]/60" style={delay(1.6)}>
        Move your cursor over the drawing to scatter the gold. Press and hold to swirl it in.
      </p>

      <button
        type="button"
        onClick={toggle}
        aria-pressed={mode === 'snapped'}
        disabled={mode === 'idle'}
        className="relative z-10 mx-auto mt-4 block rounded-full border border-[#C5A572]/50 px-6 py-3 text-xs font-medium uppercase tracking-[0.14em] text-[#C5A572] transition-colors hover:border-[#C5A572] hover:bg-[#C5A572] hover:text-[#1B271F] disabled:opacity-40"
      >
        {mode === 'snapped' ? 'Bring it back' : 'Snap'}
      </button>
    </section>
  );
}
