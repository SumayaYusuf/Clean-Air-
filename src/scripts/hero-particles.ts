// "Clean air" motes for the homepage hero: a few faint white dots drifting
// upward. One small canvas, requestAnimationFrame, no libraries.
//
// - Paused while the hero is off screen or the tab is hidden.
// - prefers-reduced-motion: a single static, very faint frame; no animation.
// - Dots are kept very faint over the headline and the header band so they
//   never reduce text contrast.

interface Mote {
  x: number; // base x (px)
  y: number; // current y (px)
  r: number; // radius 1–3px
  alpha: number; // peak opacity 0.25–0.55
  speed: number; // px per second (a crossing takes 12–22s)
  sway: number; // horizontal sway amplitude (px)
  swayRate: number; // radians per second
  phase: number;
  life: number; // 0..1 progress through its climb, drives fade in/out
}

const HEADER_BAND = 80; // keep dots faint under the 72px header
const TEXT_DIM = 0.12; // opacity multiplier inside protected areas

const countFor = (w: number) => (w < 600 ? 18 : w < 900 ? 28 : 40);

export function startHeroParticles(canvas: HTMLCanvasElement, hero: HTMLElement, protect: HTMLElement | null) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let w = 0;
  let h = 0;
  let motes: Mote[] = [];
  let guard = { x: 0, y: 0, w: 0, h: 0 };
  let raf = 0;
  let last = 0;
  let visible = true;

  const rand = (a: number, b: number) => a + Math.random() * (b - a);

  const make = (life = Math.random()): Mote => {
    const crossSeconds = rand(12, 22);
    return {
      x: rand(0, w),
      y: h - life * (h + 20),
      r: rand(1, 3),
      alpha: rand(0.25, 0.55),
      speed: (h + 20) / crossSeconds,
      sway: rand(6, 18),
      swayRate: rand(0.3, 0.8),
      phase: rand(0, Math.PI * 2),
      life,
    };
  };

  const measure = () => {
    const box = hero.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = box.width;
    h = box.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (protect) {
      const t = protect.getBoundingClientRect();
      const pad = 16;
      guard = { x: t.left - box.left - pad, y: t.top - box.top - pad, w: t.width + pad * 2, h: t.height + pad * 2 };
    }
    const n = countFor(w);
    // Scatter starting points through the climb so they never pulse in sync.
    motes = Array.from({ length: n }, () => make());
    canvas.dataset.count = String(n);
  };

  const dimAt = (x: number, y: number) =>
    y < HEADER_BAND ||
    (x > guard.x && x < guard.x + guard.w && y > guard.y && y < guard.y + guard.h)
      ? TEXT_DIM
      : 1;

  const draw = (t: number, staticFrame = false) => {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      const x = m.x + (staticFrame ? 0 : Math.sin(t * m.swayRate + m.phase) * m.sway);
      // Fade in at the start of the climb and out at the end.
      const envelope = staticFrame ? 0.35 : Math.sin(Math.PI * m.life);
      const a = m.alpha * envelope * dimAt(x, m.y);
      if (a < 0.01) continue;
      ctx.beginPath();
      ctx.arc(x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.fill();
    }
  };

  const step = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y -= m.speed * dt;
      m.life = (h - m.y) / (h + 20);
      if (m.life >= 1) motes[i] = make(0);
    }
    draw(now / 1000);
    raf = requestAnimationFrame(step);
  };

  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    canvas.dataset.state = "paused";
  };

  const sync = () => {
    stop();
    if (reduced.matches) {
      draw(0, true); // static, very faint scatter
      canvas.dataset.state = "static";
      return;
    }
    if (visible && !document.hidden) {
      raf = requestAnimationFrame(step);
      canvas.dataset.state = "running";
    }
  };

  measure();
  sync();

  new ResizeObserver(() => {
    measure();
    sync();
  }).observe(hero);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);

  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
}
