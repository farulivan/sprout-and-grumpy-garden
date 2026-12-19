// The land behind the fight, far to near: mountains, wooded hills with a cottage, a flowery meadow with the
// garden path Sunny is blocking, a few swaying trees, and the garden fence with its hedges. The stage's
// landscape (../stage/art.ts) is made of the same mountains, hills and trees. Far things are pale, bluish and
// outline-free on purpose: it pushes them back so the characters stand out.
import type { GameObjects, Scene } from 'phaser';
import { GROUND, TAU, W } from '../../../config';
import { bake, INV, part, SOFT } from '../../art/bake';
import { mix, rgba } from '../../art/color';
import {
  across,
  brush,
  circle,
  glow,
  inside,
  leaf,
  line,
  linear,
  roundRect,
  seeded,
  swell,
  taper,
  wave,
  type Ctx,
  type Span,
} from '../../art/draw';
import { PAD } from './sky';
import type { Weather } from './weather';

const X0 = -PAD,
  X1 = W + PAD,
  WIDE = W + PAD * 2,
  ALL: Span = { x0: X0, x1: X1 };

export const FAR_P = 1920; // the mountains and the far hills repeat every this many pixels
export const LAND_TOP = 236; // nothing in the landscape reaches higher than this

// The skyline is all slow curves. (A wave's absolute value would be quicker to write, but it comes to a point
// in every valley, and a kink in a line this long is the first thing an eye finds.)
const peak = (x: number, k: number, phase: number, sharp: number) =>
  ((1 + wave(x, FAR_P, k, phase)) / 2) ** sharp;
const farMountainY = (x: number) => 296 - 34 * peak(x, 4, 2.9, 1.5) - 14 * peak(x, 9, 1.2, 1.3);
const mountainY = (x: number) =>
  330 - 54 * peak(x, 3, 0.6, 1.6) - 22 * peak(x, 7, 2.1, 1.4) - 7 * peak(x, 13, 0.4, 1);
export const farY = (x: number) => 362 - 26 * wave(x, FAR_P, 2, 1) - 12 * wave(x, FAR_P, 6, 0.4);
const meadowY = (x: number) => 404 - 22 * Math.sin(x * 0.0068 + 3.2) - 9 * Math.cos(x * 0.021);

// [x, y of the trunk's foot, size, kind]
const TREES = [
  [58, 453, 1.05, 0],
  [196, 448, 0.78, 1],
  [300, 447, 0.6, 0],
  [478, 446, 0.7, 2],
  [948, 455, 1.12, 2],
] as const;
const TREE_KINDS = [
  { leaves: ['#3f9450', '#62b656', '#a5e37c'], dots: '#ff6b5e', trunk: ['#b58052', '#7d5233'] }, // apple
  { leaves: ['#e584b0', '#fbb0d0', '#ffe2ef'], dots: '#ffffff', trunk: ['#a5714d', '#6f4a34'] }, // blossom
  { leaves: ['#358658', '#54aa6c', '#95d99a'], dots: null, trunk: ['#a97a55', '#74503a'] }, // tall
] as const;

// The arena's meadow: its bushes [x, size], and its flowers.
const MEADOW_TOP = 352; // the bushes stay below this
const MEADOW_BUSHES = [
  [356, 12],
  [377, 17],
  [400, 12],
  [884, 13],
  [906, 18],
  [930, 12],
] as const;
const MEADOW_FLOWERS: readonly Patch[] = [
  [14, 36, 40, '#ff9ec2'],
  [136, 24, 26, '#ffe680'],
  [250, 44, 42, '#ffffff'],
  [402, 30, 32, '#ffe680'],
  [520, 50, 44, '#ffffff'],
  [566, 22, 24, '#ff9ec2'],
  [700, 50, 34, '#c7a9ff'],
  [872, 44, 40, '#ffffff'],
  [952, 26, 28, '#ffb38a'],
];

type Lump = readonly [number, number, number];

// The outline of a hill: everything under y(x), down to `bottom`.
export function ridge(c: Ctx, y: (x: number) => number, { x0, x1 }: Span, bottom: number) {
  c.beginPath();
  c.moveTo(x0, bottom);
  for (let x = x0; x < x1; x += 4) c.lineTo(x, y(x));
  c.lineTo(x1, y(x1));
  c.lineTo(x1, bottom);
  c.closePath();
}

// Two ranges of mountains, the farther one paler, with the light coming over their left shoulders.
export function drawMountains(c: Ctx, s: Span) {
  // each goes down only as far as it shows: what is in front of it hides the rest
  for (const [y, bottom, lit, foot, shade] of [
    [farMountainY, 334, '#c3dcf5', '#dcedf7', '#a9c9ec'],
    [mountainY, 404, '#b3cff0', '#e6f3f4', '#8db0dd'],
  ] as const) {
    ridge(c, y, s, bottom);
    c.fillStyle = linear(c, 0, 246, 0, 390, [lit, mix(lit, foot, 0.6), foot]);
    c.fill();
    // the same range again, moved away from the light and a little darker, but no higher than it was: what is
    // left uncovered is the light on it
    for (const [dx, dy, alpha] of [
      [12, 8, 0.3],
      [34, 26, 0.26],
    ]) {
      ridge(c, (x) => Math.max(y(x), y(x - dx) + dy), s, bottom);
      c.fillStyle = linear(c, 0, 256, 0, 350, [rgba(shade, alpha), rgba(shade, 0)]);
      c.fill();
    }
  }
}

// A clump of trees far off, on (x, y): round heads, and the light on each from the upper left.
function grove(c: Ctx, x: number, y: (x: number) => number, n: number, r: number, rand: () => number) {
  const heads = Array.from({ length: n }, (_, i): Lump => {
    const hx = x + (i - (n - 1) / 2) * r * 1.25 + (rand() - 0.5) * r * 0.5,
      hr = r * (0.72 + rand() * 0.5);
    return [hx, y(hx) - hr * 0.5, hr];
  });
  for (const [dx, dy, k, color] of [
    [0, 0, 1, '#74b596'],
    [-0.14, -0.18, 0.8, '#8bc6a6'],
    [-0.28, -0.34, 0.46, '#a6d8b9'],
  ] as const)
    for (const [hx, hy, hr] of heads) {
      circle(c, hx + hr * dx, hy + hr * dy, hr * k);
      c.fillStyle = color;
      c.fill();
    }
}

// A little cottage far away, standing on the hill at x.
function farCottage(c: Ctx, x: number, roof: string) {
  const y = farY(x) + 3;
  c.fillStyle = '#c96a58';
  c.fillRect(x + 4, y - 23, 4, 8);
  c.fillStyle = '#fff4de';
  c.fillRect(x - 10, y - 12, 20, 12);
  c.fillStyle = 'rgba(190,170,140,0.5)';
  c.fillRect(x + 3, y - 12, 7, 12);
  c.beginPath();
  c.moveTo(x - 14, y - 10);
  c.quadraticCurveTo(x - 6, y - 21, x, y - 23);
  c.quadraticCurveTo(x + 6, y - 21, x + 14, y - 10);
  c.quadraticCurveTo(x, y - 13, x - 14, y - 10);
  c.closePath();
  c.fillStyle = roof;
  c.fill();
  c.fillStyle = '#8a6a55';
  roundRect(c, x - 2.5, y - 8, 5, 8, 2.4);
  c.fill();
  for (let i = 0; i < 3; i++) glow(c, x + 8 + i * 5, y - 30 - i * 9, 6 + i * 2, '#ffffff', 0.5 - i * 0.12);
}

// Wooded hills going off into the haze. cottages: [x, roof] of each.
export function drawFarHills(c: Ctx, s: Span, cottages: readonly (readonly [number, string])[]) {
  const rand = seeded(21),
    wide = s.x1 - s.x0,
    clear = (x: number) => cottages.every(([at]) => Math.abs(x - at) > 34);
  // clumps of trees along the skyline, with the bare hill between them
  for (let x = s.x0 + 20; x < s.x1 - 20;) {
    const n = 2 + Math.floor(rand() * 5),
      r = 8 + rand() * 5,
      half = (n * r * 1.25) / 2,
      at = x + half,
      seed = Math.floor(rand() * 1e6);
    if (clear(at)) across(s, (dx) => grove(c, at + dx, (v) => farY(v) + 1, n, r, seeded(seed)));
    x = at + half + 14 + rand() * 60;
  }
  ridge(c, farY, s, GROUND);
  c.fillStyle = linear(c, 0, 326, 0, 440, ['#a6d8b6', '#b9e1c2', '#d2ecd0']);
  c.fill();
  // fields, following the lie of the land
  for (const [down, sway, color, alpha] of [
    [16, 5, '#8fcaa6', 0.5],
    [38, 8, '#a9d8b2', 0.7],
    [62, 6, '#c4e7c6', 0.7],
  ] as const) {
    ridge(c, (x) => farY(x - 20) + down + sway * wave(x, FAR_P, 5, down), s, GROUND);
    c.fillStyle = rgba(color, alpha);
    c.fill();
  }
  for (let i = 0; i < 11; i++) {
    const x = s.x0 + ((i + 0.2 + rand() * 0.6) / 11) * wide,
      down = 20 + rand() * 30,
      n = 1 + Math.floor(rand() * 3),
      seed = Math.floor(rand() * 1e6);
    across(s, (dx) => {
      glow(c, x + dx + 3, farY(x) + down + 2, n * 8 + 6, '#5f9f82', 0.4, 5);
      grove(c, x + dx, () => farY(x) + down, n, 7, seeded(seed));
    });
  }
  for (const [x, roof] of cottages) farCottage(c, x, roof);
}

// Bushy leaves: round lumps in shade, the same again smaller and nearer the light, and a soft light on each,
// so they read as a few big puffs. Here and there a sprig of leaves says what they are made of.
export function foliage(
  c: Ctx,
  lumps: readonly Lump[],
  [dark, mid, light]: readonly string[],
  rand: () => number,
) {
  const pass = (dx: number, dy: number, k: number, color: string) => {
    c.fillStyle = color;
    for (const [x, y, r] of lumps) {
      circle(c, x + dx, y + dy, r * k);
      c.fill();
    }
  };
  pass(0, 0, 1, dark);
  pass(-2, -3.5, 0.88, mid);
  for (const [x, y, r] of lumps) glow(c, x - r * 0.26, y - r * 0.34, r * 0.62, light, 0.95);
  for (const [x, y, r] of lumps) {
    const lit = rand() < 0.6,
      a = (lit ? Math.PI * 1.2 : Math.PI * 0.25) + (rand() - 0.5) * 1.1,
      px = x + Math.cos(a) * r * 0.42,
      py = y + Math.sin(a) * r * 0.42;
    c.fillStyle = rgba(lit ? light : dark, lit ? 0.95 : 0.6);
    for (const turn of [-0.75, 0, 0.75]) {
      leaf(c, px, py, 7.5 - Math.abs(turn) * 2, 2.6, -Math.PI / 2 + turn, 0.5, 0.8);
      c.fill();
    }
  }
}

// A patch of flowers on a hillside: where it is, how far below the hilltop, how wide to each side, and its
// colour.
export type Patch = readonly [x: number, down: number, wide: number, colour: string];

// A hill near enough to show its flowers, its top at y(x): round bushes [x, size] along its skyline, the sun
// catching the top of it, folds in the grass, and the patches. What is near the hilltop is far away, so the
// flowers get bigger on the way down. path() draws a way across it.
export function drawHillside(
  c: Ctx,
  y: (x: number) => number,
  s: Span,
  bushes: readonly (readonly [number, number])[],
  patches: readonly Patch[],
  path?: () => void,
) {
  const rand = seeded(5),
    wide = s.x1 - s.x0,
    hill = () => ridge(c, y, s, GROUND);
  for (const [x, r] of bushes)
    across(s, (dx) => {
      for (const [off, k, color] of [
        [0, 1, '#79c463'],
        [-0.14, 0.82, '#93d678'],
        [-0.3, 0.46, '#b4e993'],
      ] as const) {
        circle(c, x + dx + r * off, y(x) - r * 0.2 + r * off * 1.2, r * k);
        c.fillStyle = color;
        c.fill();
      }
    });
  hill();
  c.fillStyle = linear(c, 0, 374, 0, GROUND, ['#b6ea8e', '#98da75', '#84cd67']);
  c.fill();
  inside(c, hill, () => {
    const skyline = (down: number) => {
      c.beginPath();
      for (let x = s.x0 - 8; x <= s.x1 + 8; x += 4) c.lineTo(x, y(x) + down);
    };
    skyline(3);
    line(c, '#e2fab0', 10, 0.3);
    skyline(0);
    line(c, '#e8fcbc', 5, 0.75);
    for (const [down, sway] of [
      [24, 5],
      [46, 7],
    ]) {
      ridge(c, (x) => y(x - 26) + down + sway * wave(x, wide, 3, down), s, GROUND);
      c.fillStyle = rgba('#74c05c', 0.3);
      c.fill();
    }
    path?.();
    for (const [x, down, half, colour] of patches) {
      const n = Math.round(half * 0.75),
        flat = 0.2 + down * 0.002,
        reach = half * 1.25;
      across(s, (dx) => glow(c, x + dx, y(x) + down, reach, '#5fae4c', 0.28, half * flat * 1.7), x, reach);
      // its flowers, spread like the seeds of a sunflower so that none crowd together, and filled at once
      c.beginPath();
      for (let i = 0; i < n; i++) {
        const far = Math.sqrt((i + 0.5) / n),
          px = x + Math.cos(i * 2.4) * far * half + (rand() - 0.5) * 3,
          py = y(px) + down + Math.sin(i * 2.4) * far * half * flat + (rand() - 0.5) * 2,
          r = (1 + down * 0.017) * (0.85 + rand() * 0.4);
        across(
          s,
          (dx) => {
            c.moveTo(px + dx + r, py);
            c.arc(px + dx, py, r, 0, TAU);
          },
          x,
          reach,
        );
      }
      c.fillStyle = colour;
      c.fill();
    }
    c.fillStyle = linear(c, 0, GROUND - 24, 0, GROUND, ['rgba(70,140,60,0)', 'rgba(70,140,60,0.35)']);
    c.fillRect(s.x0, GROUND - 24, wide, 24);
  });
}

// The garden path, winding down the hill to the gate that Sunny is standing in front of.
function drawPath(c: Ctx) {
  const at = (u: number) => 793 - 168 * u + 44 * Math.sin(u * Math.PI * 1.7),
    down = (u: number) => GROUND + 4 - 96 * u ** 0.85,
    half = (u: number) => 3 + 27 * (1 - u) ** 1.5,
    // fills what is between two lines along it, where -1 is its left edge and 1 its right
    band = (left: number, right: number, fill: string | CanvasGradient, more = 0) => {
      c.beginPath();
      for (let i = 0; i <= 40; i++) c.lineTo(at(i / 40) + half(i / 40) * left - more, down(i / 40));
      for (let i = 40; i >= 0; i--) c.lineTo(at(i / 40) + half(i / 40) * right + more, down(i / 40));
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    };
  band(-1, 1, 'rgba(96,160,72,0.55)', 1.6); // the grass at its edges
  band(-1, 1, linear(c, 0, 376, 0, GROUND, ['#f4eac2', '#ead6a0']));
  band(-0.2, 0.55, 'rgba(255,250,226,0.5)'); // worn paler down the middle
}

// A tree with its foot at (0, 0).
export function drawTree(c: Ctx, kind: number, rand: () => number) {
  const k = TREE_KINDS[kind],
    tall = kind === 2,
    th = tall ? 50 : 58;
  // trunk, spreading into roots at the foot, with two branches reaching into the leaves
  const trunk = () => {
    c.beginPath();
    c.moveTo(-15, 4);
    c.bezierCurveTo(-7, 1, -5.5, -th * 0.4, -6, -th);
    c.lineTo(6, -th);
    c.bezierCurveTo(5.5, -th * 0.4, 8, 1, 16, 4);
    c.quadraticCurveTo(7, 3, 4, 5.5);
    c.quadraticCurveTo(-3, 3, -15, 4);
    c.closePath();
  };
  c.fillStyle = k.trunk[1];
  for (const d of [-1, 1]) {
    brush(c, [d * 1.5, -th + 10], [d * 6, -th - 6], [d * 18, -th - 20], taper(7, 3));
    c.fill();
  }
  trunk();
  c.fillStyle = linear(c, -8, 0, 9, 0, [k.trunk[0], k.trunk[1]]);
  c.fill();
  c.fillStyle = rgba(mix(k.trunk[1], '#2a1608', 0.35), 0.5);
  for (const [x, y, len] of [
    [-1.5, -10, 22],
    [2.6, -26, 20],
  ]) {
    brush(c, [x, y], [x + 1.2, y - len / 2], [x, y - len], swell(2));
    c.fill();
  }

  const lumps: Lump[] = [];
  if (tall) {
    lumps.push([0, -66, 23], [-9, -84, 20], [9, -93, 21], [-2, -112, 20], [1, -131, 14]);
  } else {
    const cy = -94,
      R = kind === 0 ? 31 : 28;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + rand() * 0.4;
      lumps.push([Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.62, R * (0.55 + rand() * 0.2)]);
    }
    lumps.push([0, cy, R * 0.9]);
  }
  foliage(c, lumps, k.leaves, rand);
  if (k.dots)
    for (let i = 0; i < 8; i++) {
      // spread round the crown, so that no two grow on top of each other
      const a = i * 2.4 + rand() * 0.5,
        d = Math.sqrt((i + 0.6) / 8),
        px = Math.cos(a) * d * 35,
        py = -93 + Math.sin(a) * d * 27;
      circle(c, px, py, kind === 0 ? 3.4 : 2.6);
      c.fillStyle = k.dots;
      c.fill();
      circle(c, px - 1, py - 1.1, 1);
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.fill();
    }
  // soft shade where the leaves hang over the trunk
  glow(c, 2, -th + 2, 16, '#1d3b24', 0.3, 6);
}

// A rounded hedge sitting on the ground at (x, y).
export function drawHedge(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  rand: () => number,
  flowers: string | null,
) {
  const lumps: Lump[] = [];
  const n = Math.max(3, Math.round(w / 22));
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1),
      r = h * (0.5 + 0.28 * Math.sin(u * Math.PI)) + rand() * 3;
    lumps.push([x + (u - 0.5) * (w - h * 0.8), y - r * 0.82, r]);
  }
  foliage(c, lumps, ['#3d9a4c', '#5cb85b', '#a3e385'], rand);
  if (flowers)
    for (let i = 0; i < w / 11; i++) {
      const [lx, ly, r] = lumps[i % lumps.length],
        a = Math.PI * (1.08 + rand() * 0.84),
        d = r * (0.25 + rand() * 0.55);
      circle(c, lx + Math.cos(a) * d, ly + Math.sin(a) * d, 2.3);
      c.fillStyle = flowers;
      c.fill();
    }
}

function drawFence(c: Ctx, rand: () => number) {
  const gate = [736, 850]; // the garden path runs through here
  const post = '#f1e8cc',
    shade = '#cfc29b';
  const gap = (x: number) => x > gate[0] - 6 && x < gate[1] - 4;
  for (const y of [441, 455]) {
    c.fillStyle = shade;
    c.fillRect(X0, y + 3, gate[0] - X0, 2.5);
    c.fillRect(gate[1], y + 3, X1 - gate[1], 2.5);
    c.fillStyle = post;
    c.fillRect(X0, y, gate[0] - X0, 3.5);
    c.fillRect(gate[1], y, X1 - gate[1], 3.5);
  }
  for (let x = X0 + 4; x < X1; x += 17) {
    if (gap(x)) continue;
    const top = 431 + rand() * 4,
      w = 9;
    c.beginPath();
    c.moveTo(x, GROUND + 2);
    c.lineTo(x, top + 6);
    c.lineTo(x + w / 2, top);
    c.lineTo(x + w, top + 6);
    c.lineTo(x + w, GROUND + 2);
    c.closePath();
    c.fillStyle = linear(c, x, 0, x + w, 0, [post, shade]);
    c.fill();
  }
  for (const x of gate) {
    roundRect(c, x - 6, 421, 12, 50, 3);
    c.fillStyle = linear(c, x - 6, 0, x + 6, 0, ['#f8f0d6', '#cdbf97']);
    c.fill();
    circle(c, x, 418, 6.5);
    c.fillStyle = '#f3ead0';
    c.fill();
    circle(c, x - 2, 416, 2.2);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fill();
  }
}

export function bakeLand(scene: Scene) {
  const tall = GROUND - LAND_TOP;
  bake(scene, 'bg-mountains', WIDE, tall, PAD, -LAND_TOP, (c) => drawMountains(c, ALL), SOFT);
  bake(scene, 'bg-far', WIDE, tall, PAD, -LAND_TOP, (c) => drawFarHills(c, ALL, [[318, '#e8806a']]), SOFT);

  bake(scene, 'bg-meadow', WIDE, GROUND - MEADOW_TOP, PAD, -MEADOW_TOP, (c) =>
    drawHillside(c, meadowY, ALL, MEADOW_BUSHES, MEADOW_FLOWERS, () => drawPath(c)),
  );

  TREE_KINDS.forEach((_, kind) =>
    bake(scene, `tree-${kind}`, 136, 172, 68, 166, (c) => drawTree(c, kind, seeded(40 + kind))),
  );

  bake(scene, 'bg-garden', WIDE, GROUND + 4 - 404, PAD, -404, (c) => {
    const rand = seeded(8);
    drawFence(c, rand);
    drawHedge(c, 4, GROUND, 96, 32, rand, '#ffffff');
    drawHedge(c, 150, GROUND, 64, 24, rand, null);
    drawHedge(c, 396, GROUND, 104, 34, rand, '#ffd0e4');
    drawHedge(c, 588, GROUND, 70, 26, rand, null);
    drawHedge(c, 908, GROUND, 110, 38, rand, '#fff3a8');
    // a breath of haze so the fence sits behind the fight
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(200,236,196,0.36)';
    c.fillRect(X0, 400, WIDE, 80);
    c.globalCompositeOperation = 'source-over';
  });

  // soft dark patch under a tree
  bake(scene, 'tree-shadow', 110, 22, 55, 11, (c) => glow(c, 0, 0, 52, '#23502e', 0.35, 9), SOFT);
}

export class Land {
  private mountains: GameObjects.Image;
  private far: GameObjects.Image;
  private meadow: GameObjects.Image;
  private garden: GameObjects.Image;
  private trees: GameObjects.Image[];
  private shadows: GameObjects.Image[];

  constructor(scene: Scene, layer: GameObjects.Container) {
    this.mountains = part(scene, 'bg-mountains');
    this.far = part(scene, 'bg-far');
    this.meadow = part(scene, 'bg-meadow');
    this.garden = part(scene, 'bg-garden');
    this.shadows = TREES.map(([x, y, s]) => part(scene, 'tree-shadow', x, y).setScale(s));
    this.trees = TREES.map(([x, y, s, kind]) => part(scene, `tree-${kind}`, x, y).setScale(INV * s));
    layer.add([this.mountains, this.far, this.meadow, ...this.shadows, ...this.trees, this.garden]);
  }

  sync(t: number, weather: Weather, pan: number) {
    const { look } = weather;
    this.mountains.setX(pan * 12).setTint(look.hillTint);
    this.far.setX(pan * 10).setTint(look.hillTint);
    this.meadow.setX(pan * 7).setTint(look.landTint);
    this.garden.setX(pan * 3).setTint(look.landTint);
    const gust = 1 + look.wind * 2.5;
    TREES.forEach(([x, , s], i) => {
      // trees lean with the wind (it blows from Sunny's side) and rock a little
      const sway = Math.sin(t * (1.1 + look.wind) + x * 0.05) * 0.022 * gust - look.wind * 0.05;
      this.trees[i]
        .setX(x + pan * 5)
        .setRotation(sway * (0.6 + s * 0.4))
        .setTint(look.landTint);
      this.shadows[i].setX(x + pan * 5);
    });
  }
}
