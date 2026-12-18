// Canvas 2D helpers: paths, gradients, and the shading tricks that give the code-drawn shapes some volume.
// The light in this game always comes from the top left (where the sun hangs), so highlights sit on the
// upper left of things and shadows on the lower right.
import { TAU } from '../../config';
import { Rng } from '../../sim/rng';
import { rgba } from './color';

export type Ctx = CanvasRenderingContext2D;
// The game's one typeface. BootScene waits for it to load before anything is baked.
export const FONT = 'Fredoka, sans-serif';
export type Paint = string | CanvasGradient;
// Gradient stops: colours spread evenly, or [position, colour] pairs.
export type Stops = readonly (string | readonly [number, string])[];
export type Pt = readonly [number, number];

// A repeatable stream of random numbers (0..1) for scattering details: the art comes out the same every time.
export function seeded(seed: number): () => number {
  const rng = new Rng(seed);
  return () => rng.next();
}

// ---- path helpers (they only build the path; fill or stroke it afterwards) ----
export function circle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}
export function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
}
export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function heart(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.7, y - s * 1.3, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s * 0.9);
  ctx.closePath();
}
// Four-pointed twinkle.
export function sparkle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
}
// A leaf (or petal) growing from (x, y) for len pixels in direction rot. wid is its half-width, belly is
// how far along its widest part sits (0.5 = middle), and tip < 1 rounds the point off.
export function leaf(
  ctx: Ctx,
  x: number,
  y: number,
  len: number,
  wid: number,
  rot = 0,
  belly = 0.45,
  tip = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const b = len * belly,
    t = len * (0.55 + 0.45 * tip);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(b * 0.4, -wid * 1.25, t, -wid * (1.6 - tip), len, 0);
  ctx.bezierCurveTo(t, wid * (1.6 - tip), b * 0.4, wid * 1.25, 0, 0);
  ctx.closePath();
  ctx.restore();
}
// A closed, smooth shape through the given points (they act as control points, so it stays inside them).
export function smooth(ctx: Ctx, pts: readonly Pt[]) {
  const n = pts.length,
    mid = (i: number): Pt => {
      const a = pts[i % n],
        b = pts[(i + 1) % n];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
  ctx.beginPath();
  ctx.moveTo(...mid(n - 1));
  for (let i = 0; i < n; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], ...mid(i));
  ctx.closePath();
}
// A lumpy circle. rand() returns 0..1; amp is how lumpy (0 = a circle).
export function blob(ctx: Ctx, x: number, y: number, r: number, rand: () => number, bumps = 9, amp = 0.16) {
  const pts: Pt[] = [];
  for (let i = 0; i < bumps; i++) {
    const a = (i / bumps) * TAU,
      d = r * (1.08 + (rand() - 0.5) * 2 * amp);
    pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
  }
  smooth(ctx, pts);
}
// A blade of grass from (x, y) up to height h, leaning by lean pixels at the tip.
export function blade(ctx: Ctx, x: number, y: number, h: number, w: number, lean: number) {
  ctx.beginPath();
  addBlade(ctx, x, y, h, w, lean);
}
// The same added to the current path, so that many of one colour can be filled at once, which is far quicker.
export function addBlade(ctx: Ctx, x: number, y: number, h: number, w: number, lean: number) {
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w / 2 + lean * 0.3, y - h * 0.6, x + lean, y - h);
  ctx.quadraticCurveTo(x + w / 2 + lean * 0.5, y - h * 0.5, x + w / 2, y);
  ctx.closePath();
}

// One stroke of a brush along a path: at(u) is where it goes, u running from 0 to 1, and width(u) is how wide
// it is there, so it can swell and thin out where a plain line would end like a cut pipe. Its far end is
// round.
export function sweep(ctx: Ctx, at: (u: number) => Pt, width: (u: number) => number) {
  const n = 28,
    pts = Array.from({ length: n + 1 }, (_, i) => at(i / n)),
    back: Pt[] = []; // down its other side
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(n, i + 1)],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      k = width(i / n) / 2 / (Math.hypot(dx, dy) || 1);
    ctx.lineTo(x + dy * k, y - dx * k);
    back.push([x - dy * k, y + dx * k]);
  });
  const [x, y] = pts[n],
    tip = Math.atan2(y - pts[n - 1][1], x - pts[n - 1][0]);
  ctx.arc(x, y, width(1) / 2, tip - Math.PI / 2, tip + Math.PI / 2);
  for (const q of back.reverse()) ctx.lineTo(...q);
  ctx.closePath();
}
// The same along a curve from a to c, bending toward b: a branch, a root, a groove in bark.
export function brush(ctx: Ctx, a: Pt, b: Pt, c: Pt, width: (u: number) => number) {
  const along = (u: number, i: 0 | 1) => (1 - u) ** 2 * a[i] + 2 * (1 - u) * u * b[i] + u * u * c[i];
  sweep(ctx, (u) => [along(u, 0), along(u, 1)], width);
}
// Widths for them: from one to another, and thin at both ends.
export const taper = (from: number, to: number) => (u: number) => from + (to - from) * u;
export const swell = (most: number) => (u: number) => most * Math.sin(u * Math.PI) ** 0.8;

// The edge of something soft that hangs in rounded lobes, or billows up in them: turf over soil, moss,
// leaves. Each lobe is [how wide, how deep], and a negative depth goes up. lobe() is one of them as points,
// from (0, 0) to (its width, 0): a round belly, and a small round dip on either side where it meets the next,
// so nothing about it looks like teeth.
export type Lobe = readonly [width: number, depth: number];
export function lobe([w, d]: Lobe): Pt[] {
  const dip = Math.min(w * 0.1, Math.abs(d) * 0.35),
    way = Math.sign(d),
    half: Pt[] = [];
  for (let i = 0; i < 5; i++) {
    const a = ((i / 5) * Math.PI) / 2;
    half.push([dip * Math.sin(a), way * dip * (1 - Math.cos(a))]);
  }
  for (let i = 0; i <= 12; i++) {
    const u = i / 24;
    half.push([
      dip + (w - dip * 2) * u * u * (3 - 2 * u),
      way * (dip + 4 * (Math.abs(d) - dip) * u * (1 - u)),
    ]);
  }
  return [...half, ...half.map(([x, y]): Pt => [w - x, y]).reverse()];
}
// Carry the path on from (x, y) to the right, one lobe after another.
export function lobes(ctx: Ctx, x: number, y: number, list: readonly Lobe[]) {
  for (const l of list) {
    for (const [dx, dy] of lobe(l)) ctx.lineTo(x + dx, y + dy);
    x += l[0];
  }
}
// Lobes that fill exactly `total`, each about as wide and as deep as it is told, give or take.
export function lobeRow(
  total: number,
  rand: () => number,
  [w0, w1]: readonly [number, number],
  [d0, d1]: readonly [number, number],
): Lobe[] {
  const widths: number[] = [];
  for (let sum = 0; sum < total - w0 / 2; sum += widths[widths.length - 1])
    widths.push(w0 + rand() * (w1 - w0));
  const fit = total / widths.reduce((a, b) => a + b, 0);
  return widths.map((w) => [w * fit, d0 + rand() * (d1 - d0)] as const);
}

// ---- strips that repeat ----
// A wave that fits k times into a strip p long, so its two ends meet.
export const wave = (x: number, p: number, k: number, phase = 0) => Math.sin((x / p) * TAU * k + phase);
// Draw something again a strip to either side, so a feature near one end carries on across the seam. Told where
// it is and how far it reaches to each side of that, this leaves out the copies that would miss the strip.
export const repeat = (p: number, draw: (dx: number) => void, x = 0, reach = Infinity) => {
  for (const dx of [-p, 0, p]) if (x + dx + reach > 0 && x + dx - reach < p) draw(dx);
};
// The stretch a drawing covers, from x0 to x1. One that loops is a strip: across() repeats what is drawn on
// it.
export interface Span {
  readonly x0: number;
  readonly x1: number;
  readonly loops?: boolean;
}
export const across = (s: Span, draw: (dx: number) => void, x = 0, reach = Infinity) =>
  s.loops ? repeat(s.x1 - s.x0, draw, x - s.x0, reach) : draw(0);

// ---- paint helpers ----
function addStops(g: CanvasGradient, stops: Stops) {
  stops.forEach((s, i) =>
    typeof s === 'string'
      ? g.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, s)
      : g.addColorStop(s[0], s[1]),
  );
  return g;
}
export function linear(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: Stops) {
  return addStops(ctx.createLinearGradient(x0, y0, x1, y1), stops);
}
// (fx, fy) is where the brightest point sits; it defaults to the centre.
export function radial(ctx: Ctx, x: number, y: number, r: number, stops: Stops, fx = x, fy = y) {
  return addStops(ctx.createRadialGradient(fx, fy, 0, x, y, r), stops);
}

// Run paint() so that it only shows inside the shape build() makes.
export function inside(ctx: Ctx, build: () => void, paint: () => void) {
  ctx.save();
  build();
  ctx.clip();
  paint();
  ctx.restore();
}
// Rub out what has been drawn, little by little from a (where all of it stays) to b, and everything past b:
// how a thing sinks into the grass, or one part runs into the next, where a line would cut it off.
export function melt(ctx: Ctx, a: Pt, b: Pt) {
  const far = 2000; // past the edge of any part
  ctx.save();
  ctx.translate(...a);
  ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = linear(ctx, 0, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), 0, ['rgba(0,0,0,0)', '#000000']);
  ctx.fillRect(0, -far, far, far * 2);
  ctx.restore();
}
// Run paint() so that it only shows where nothing has been drawn yet: a shadow or a glow behind it all.
export function behind(ctx: Ctx, paint: () => void) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  paint();
  ctx.restore();
}
// A soft round patch of colour that fades to nothing at the edge: glows, highlights, contact shadows.
export function glow(ctx: Ctx, x: number, y: number, rx: number, color: string, alpha = 1, ry = rx) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = radial(ctx, 0, 0, rx, [
    [0, rgba(color, alpha)],
    [0.5, rgba(color, alpha * 0.45)],
    [1, rgba(color, 0)],
  ]);
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

export interface Volume {
  fill: Paint;
  stroke?: string | null;
  width?: number;
  light?: number; // strength of the highlight on the upper left, 0-1
  dark?: number; // strength of the shadow on the lower right, 0-1
  shade?: string; // shadow colour
}
// Fill a roundish shape and model it like a ball lit from the top left: a soft highlight, a shadow that
// hugs the lower right edge, then the outline. (cx, cy, rx, ry) is roughly the shape's middle and size.
export function volume(
  ctx: Ctx,
  build: () => void,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  v: Volume,
) {
  const { light = 0.4, dark = 0.3, shade = '#2a1608' } = v;
  build();
  ctx.fillStyle = v.fill;
  ctx.fill();
  inside(ctx, build, () => {
    const r = Math.max(rx, ry);
    if (dark > 0) {
      ctx.fillStyle = radial(ctx, cx - rx * 0.45, cy - ry * 0.5, r * 1.75, [
        [0, rgba(shade, 0)],
        [0.55, rgba(shade, 0)],
        [0.8, rgba(shade, dark * 0.55)],
        [1, rgba(shade, dark)],
      ]);
      ctx.fillRect(cx - rx * 2, cy - ry * 2, rx * 4, ry * 4);
    }
    if (light > 0) glow(ctx, cx - rx * 0.38, cy - ry * 0.45, rx * 0.95, '#ffffff', light, ry * 0.8);
  });
  if (v.stroke) {
    build();
    ctx.lineWidth = v.width ?? 3;
    ctx.strokeStyle = v.stroke;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

// Stroke the current path. For veins, creases and other line work.
export function line(ctx: Ctx, color: Paint, width: number, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}
