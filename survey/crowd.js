// The room, seen from the stage: a standing floor, a lower bowl and an upper bowl, cut by
// aisles and a floor runway into nine sections. Each answered question lights one section in that answer's color.
/** Cold to hot, for the 1 to 10 question. */
export const HEAT = ["#4f86e0", "#5f95e2", "#7da9dc", "#9bb3d1", "#d3cfa6", "#efe08a", "#ffcf4a", "#ffb347", "#ff8f40", "#ff6a3d"];
export const COLORS = ["#4f86e0", "#5ee08a", "#ffcf4a", "#ff6a3d", "#ece7f5", "#c58bff"];
const UNLIT = "#5d4d7c";

// Seeded, so a resize or the saved picture draws the same crowd.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TIERS = [
  // section ids run left to right, and are the order questions fill them
  { rows: 9, top: 0.13, bottom: 0.37, bow: 0.12, gap: 7, size: 8, aisle: [0.52, 0.48], center: true, ids: [7, 5, 6, 8] },
  { rows: 8, top: 0.45, bottom: 0.68, bow: 0.08, gap: 8.8, size: 11, aisle: [0.35, 0.31], ids: [3, 2, 4] },
  { rows: 6, top: 0.77, bottom: 0.99, bow: 0.02, gap: 10.5, size: 15, aisle: null, center: true, ids: [0, 1] },
];

export function makeSeats(width, height, scale) {
  const next = random(7);
  const out = [];
  for (const tier of TIERS) {
    for (let r = 0; r < tier.rows; r++) {
      const f = r / (tier.rows - 1);
      const gap = tier.gap * scale * (0.9 + f * 0.2);
      const n = Math.ceil(width / gap) + 1;
      const split = tier.aisle && tier.aisle[0] + (tier.aisle[1] - tier.aisle[0]) * f;
      for (let i = 0; i < n; i++) {
        const loose = tier.aisle ? 0.28 : 0.8;
        const x = (i + (r % 2) * 0.5 + (next() - 0.5) * loose) * gap;
        const u = (x / width) * 2 - 1;
        const skip = next() < 0.07;
        const jitter = (next() - 0.5) * loose * gap * 0.6;
        const phase = next();
        const tone = next();
        if (skip) continue;
        if (split && Math.abs(Math.abs(u) - split) < Math.max(0.016, (6 * scale) / width)) continue;
        if (tier.center && Math.abs(u) < Math.max(0.012, (5 * scale) / width)) continue;
        const inner = split && Math.abs(u) < split;
        // Where this seat's section has its middle, as a distance from the center of the room.
        const middle = inner ? (tier.center ? split / 2 : 0) : split ? 0.7 : 0;
        const last = tier.ids.length - 1;
        const side = !inner ? (u < 0 ? 0 : last) : tier.center && u > 0 ? 2 : 1;
        out.push({
          x, u, phase, tone, section: tier.ids[side], size: tier.size * scale * (0.85 + f * 0.25),
          y: (tier.top + (tier.bottom - tier.top) * f - tier.bow * u * u) * height + jitter,
          // How long after the answer this light comes on: outward from the section's middle.
          delay: Math.abs(Math.abs(u) - middle) * 0.7 + (1 - f) * 0.25 + phase * 0.25,
        });
      }
    }
  }
  return out;
}

const sprites = new Map();
function sprite(color) {
  if (sprites.has(color)) return sprites.get(color);
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of [[0, "ff"], [0.2, "ff"], [0.34, "66"], [0.65, "14"], [1, "00"]]) grad.addColorStop(at, color + a);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  sprites.set(color, c);
  return c;
}

/** lit: per section, { color, at } in seconds, or undefined. wave: seconds since the finish, or null. */
export function drawCrowd(ctx, list, lit, time, wave, still) {
  for (const s of list) {
    const on = lit[s.section];
    const age = on ? time - on.at - s.delay : -1;
    const amount = still ? (on ? 1 : 0) : Math.min(1, Math.max(0, age / 0.35));
    if (amount < 1) {
      ctx.globalAlpha = 0.6 * (1 - amount);
      ctx.drawImage(sprite(UNLIT), s.x - s.size * 0.4, s.y - s.size * 0.4, s.size * 0.8, s.size * 0.8);
    }
    if (amount <= 0) continue;
    let size = s.size * 1.35;
    let y = s.y;
    let glow = 0.62 + s.tone * 0.38;
    if (!still) {
      size *= 1 + 0.9 * Math.max(0, 1 - Math.abs(age - 0.3) / 0.35); // a pop as it comes on
      glow *= 0.86 + 0.14 * Math.sin(time * 1.6 + s.phase * 6.3);
      if (wave !== null) {
        // The stadium wave, once around every six seconds.
        const lift = Math.max(0, 1 - Math.abs(((wave / 6) % 1) * 3.4 - 1.7 - s.u) / 0.3);
        y -= lift * s.size * 0.9;
        size *= 1 + lift * 0.45;
        glow += lift * 0.4;
      }
    }
    ctx.globalAlpha = Math.min(1, glow) * amount;
    ctx.drawImage(sprite(s.tone > 0.93 ? "#ffffff" : on.color), s.x - size / 2, y - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
  return lit.some(Boolean);
}

/** Runs the live crowd on a canvas. Returns { light, clear, finish }. */
export function liveCrowd(canvas) {
  const ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const lit = [];
  let list = [];
  let finishedAt = null;
  let frame = 0;
  let last = 0;
  let dpr = 1;
  const now = () => performance.now() / 1000;

  function paint(t) {
    frame = 0;
    if (document.hidden) return;
    if (!calm.matches && t - last < 32) return void schedule();
    last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const time = now();
    const alive = drawCrowd(ctx, list, lit, time, finishedAt === null ? null : time - finishedAt, calm.matches);
    if (alive && !calm.matches) schedule();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function resize() {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    list = makeSeats(box.width, box.height, Math.min(1.5, Math.max(1, box.width / 700)));
    // Resizing wipes the canvas, so draw again before the browser shows it.
    cancelAnimationFrame(frame);
    last = 0;
    paint(performance.now());
  }
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener("visibilitychange", schedule);
  calm.addEventListener("change", schedule);

  return {
    lit,
    light(section, color) { lit[section] = { color, at: now() }; schedule(); },
    clear(section) { lit[section] = undefined; schedule(); },
    finish(on) { finishedAt = on ? now() + 1.2 : null; schedule(); },
  };
}
