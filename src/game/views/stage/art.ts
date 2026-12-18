// A stage's own parts, drawn in code like everything else (see README "How it looks"): logs, bramble patches,
// the stalks under the leaf pads, the sign at the start, Sunny's gate at the end, the flowers that grow where
// a grumpy plant was cheered up, and behind it all the landscape in strips that repeat (mountains, far hills
// with cottages, the meadow, the fence), a cottage, hedges, sunflowers, and Sunny himself, small on the
// horizon. The ground itself is ../world/turf.ts, and the mountains, hills and trees are the arena's,
// ../world/land.ts.
// Strips that repeat are drawn so their two ends meet: shapes are periodic over the strip, and anything near
// one end is drawn again a strip away.
import type { Scene } from 'phaser';
import { SUNFLOWER } from '../../../chapters';
import { GROUND, TAU } from '../../../config';
import type { Rect } from '../../../sim/math';
import type { StageData } from '../../../sim/stage/stage';
import { STAGES } from '../../../sim/stage/stages';
import { bake, sharpest, SOFT } from '../../art/bake';
import { EARTH_LINE, LEAF_LINE, mix, rgba } from '../../art/color';
import {
  behind,
  brush,
  circle,
  ellipse,
  FONT,
  glow,
  inside,
  leaf,
  line,
  linear,
  melt,
  radial,
  roundRect,
  seeded,
  swell,
  taper,
  wave,
  type Ctx,
  type Pt,
  type Span,
} from '../../art/draw';
import { drawFace } from '../../art/face';
import { drawFlower, drawLeafPlatform, drawStalk, FRONT_GRASS } from '../world/ground';
import {
  drawFarHills,
  drawHedge,
  drawHillside,
  drawMountains,
  FAR_P,
  LAND_TOP,
  type Patch,
} from '../world/land';
import {
  cushion,
  drawFoot,
  drawFrontGrass,
  drawGround,
  drawGroundEnd,
  drawPit,
  GARDEN_GROUND,
  GROUND_BOTTOM,
  GROUND_TOP,
  moss,
  TILE,
  type GroundLook,
} from '../world/turf';

export const MEADOW_P = 1024; // the meadow repeats every MEADOW_P pixels
export const FENCE_P = 480; // ...and the fence every FENCE_P
export const BLOOMS = 3; // kinds of flower a cheered-up plant leaves behind
export const HEDGES = 2;

// ---- what a stage's layout needs ----

// How long the stalk under a pad is: down to the ground, or over a pit, on down out of sight.
export const stalkDrop = (p: Rect, overPit: boolean) => (overPit ? GROUND_BOTTOM : GROUND) - p.y - 8;
// The widths and lengths a stage's pads, stalks and pits come in, so each is baked once at its own size.
export function layoutSizes({ platforms, ground }: Pick<StageData, 'platforms' | 'ground'>) {
  const pits = ground.slice(1).map(([x0], i) => x0 - ground[i][1]),
    grounded = (x: number) => ground.some(([x0, x1]) => x > x0 && x < x1);
  return {
    pads: new Set(platforms.map((p) => p.w)),
    stalks: new Set(platforms.map((p) => stalkDrop(p, !grounded(p.x + p.w / 2)))),
    pits: new Set(pits),
  };
}

// ---- things on the ground ----

// What a log is made of.
export interface LogLook {
  readonly bark: readonly [string, string, string];
  readonly groove: string;
  readonly cut: readonly [string, string, string]; // its sawn end
  readonly ring: string;
  readonly pen: string;
  readonly cap: readonly [string, string, string]; // the tiny mushroom on it
}
const GARDEN_LOG: LogLook = {
  bark: ['#c08c58', '#8a5a33', '#5e3a20'],
  groove: '#4a2c16',
  cut: ['#f0d3a0', '#d9ae73', '#b5824f'],
  ring: '#a07040',
  pen: EARTH_LINE,
  cap: ['#ffab9a', '#ee5c4c', '#c8372c'],
};

// A log lying on the ground, w long and h high, its sawn end toward the viewer's right: grass has grown over
// it and up round its foot. (0, 0) is its bottom-left corner.
export function drawLog(c: Ctx, w: number, h: number, look = GARDEN_LOG, ground = GARDEN_GROUND) {
  const r = h / 2,
    end = w - r * 0.55, // the middle of the sawn end
    body = () => roundRect(c, 0, -h, w, h, r);
  body();
  c.fillStyle = linear(c, 0, -h, 0, 0, look.bark);
  c.fill();
  inside(c, body, () => {
    // grooves in the bark, each thin at both ends
    for (const [x0, x1, y, wide] of [
      [8, 40, 0.42, 2.4],
      [22, 56, 0.56, 2.2],
      [5, 30, 0.7, 2.4],
      [34, 54, 0.78, 1.8],
      [12, 46, 0.9, 2],
    ]) {
      brush(c, [x0, -h * (1 - y)], [(x0 + x1) / 2, -h * (1 - y) + 2], [x1, -h * (1 - y)], swell(wide));
      c.fillStyle = rgba(look.groove, 0.55);
      c.fill();
    }
  });
  body();
  line(c, look.pen, 2.8);
  // the sawn end, with its rings
  ellipse(c, end, -r, r * 0.55, r - 1.5);
  c.fillStyle = radial(c, end, -r, r, look.cut);
  c.fill();
  line(c, look.pen, 2.2);
  for (const k of [0.7, 0.42, 0.18]) {
    ellipse(c, end, -r, r * 0.55 * k, (r - 1.5) * k);
    line(c, look.ring, 1.2, 0.7);
  }
  moss(c, ground, 4, end - 3, () => -h + 0.5, cushion(10), 61, { wide: [9, 15] });
  // a tiny mushroom on top
  const mx = w * 0.3,
    my = -h - 3;
  roundRect(c, mx - 2.2, my - 1, 4.4, 6, 2);
  c.fillStyle = '#fff3da';
  c.fill();
  line(c, look.pen, 1.4);
  c.beginPath();
  c.moveTo(mx - 7, my);
  c.bezierCurveTo(mx - 7, my - 10, mx + 7, my - 10, mx + 7, my);
  c.quadraticCurveTo(mx, my + 2.4, mx - 7, my);
  c.closePath();
  c.fillStyle = radial(c, mx, my - 3, 9, look.cap, mx - 2.5, my - 6);
  c.fill();
  line(c, look.pen, 1.6);
  for (const [dx, dy, size] of [
    [-3, -3.4, 1.2],
    [1.8, -4.8, 1.4],
  ]) {
    circle(c, mx + dx, my + dy, size);
    c.fillStyle = '#fff';
    c.fill();
  }
  melt(c, [0, -2], [0, 2]);
  for (const [u, seed] of [
    [0.2, 61],
    [0.5, 62],
    [0.79, 63],
  ])
    drawFoot(c, w * u, 20, seeded(seed), ground.blades);
  behind(c, () => glow(c, w / 2, 1, w * 0.55, ground.shade, 0.4, 5));
}

// A patch of brambles: a few thick stems arching over each other, with big thorns along the outside of every
// arch, dark and spiky so it reads as danger at a glance; (0, 0) is its bottom-left corner.
export function drawThorns(c: Ctx, w: number, grass: readonly string[] = GARDEN_GROUND.blades) {
  // each arch: where it starts and ends, how high it goes, how thick it is, and where its thorns are; the
  // farthest first
  for (const [x0, x1, high, thick, thorns] of [
    [w * 0.42, w - 4, 25, 6, [0.3, 0.52, 0.72, 0.88]],
    [3, w * 0.62, 28, 6.4, [0.12, 0.28, 0.45, 0.62, 0.8]],
    [w * 0.3, w * 0.84, 15, 5.6, [0.2, 0.5, 0.8]],
  ] as const) {
    const at = (u: number): Pt => {
      const a = Math.PI * (1 + u);
      return [
        (x0 + x1) / 2 + ((x1 - x0) / 2) * Math.cos(a),
        6 + (high + 2) * Math.sin(a) * (1 + 0.08 * Math.cos(a)),
      ];
    };
    const stem = () => {
      c.beginPath();
      for (let i = 0; i <= 30; i++) c.lineTo(...at(i / 30));
    };
    for (const u of thorns) {
      const [x, y] = at(u),
        [ax, ay] = at(u - 0.02),
        [bx, by] = at(u + 0.02),
        out = Math.atan2(by - ay, bx - ax) - Math.PI / 2, // away from the middle of the arch
        long = thick * 0.5 + (high > 20 ? 10.5 : 8.5),
        tip = (turn: number, far: number): Pt => [
          x + Math.cos(out + turn) * far,
          y + Math.sin(out + turn) * far,
        ];
      brush(c, [x, y], tip(0, long * 0.6), tip(0.2, long), taper(9.5, 0.6));
      c.fillStyle = '#fff1d6';
      c.fill();
      line(c, '#3a0b18', 1.7);
    }
    stem();
    line(c, '#3a0b18', thick + 3.4);
    stem();
    line(c, '#9b3050', thick);
    c.save();
    c.translate(-0.9, -1.2);
    stem();
    line(c, '#dd7390', thick * 0.26, 0.85);
    c.restore();
  }
  for (const [x, y, turn] of [
    [w * 0.46, -22, -0.45],
    [w * 0.8, -17, -2.5],
  ]) {
    leaf(c, x, y, 13, 5, turn);
    c.fillStyle = '#55993f';
    c.fill();
    line(c, LEAF_LINE, 1.6);
  }
  drawFoot(c, w * 0.5, w * 0.98, seeded(41), grass);
  melt(c, [0, 0], [0, 5]);
  behind(c, () => glow(c, w / 2, 2, w * 0.62, '#173d1f', 0.45, 5));
}

// The sign by Pip's gate at the start; (0, 0) is the foot of its post.
export function drawSign(c: Ctx, text: string) {
  roundRect(c, -4, -70, 8, 76, 3);
  c.fillStyle = linear(c, -4, 0, 4, 0, ['#b5824f', '#7a4e2c']);
  c.fill();
  line(c, EARTH_LINE, 2.2);
  // the board, shaped like an arrow pointing down the path
  const board = () => {
    c.beginPath();
    c.moveTo(-58, -86);
    c.lineTo(46, -86);
    c.lineTo(62, -70);
    c.lineTo(46, -54);
    c.lineTo(-58, -54);
    c.quadraticCurveTo(-62, -70, -58, -86);
    c.closePath();
  };
  board();
  c.fillStyle = linear(c, 0, -86, 0, -54, ['#f3d29a', '#d9a866', '#b9844b']);
  c.fill();
  inside(c, board, () => {
    for (const y of [-78, -66, -58]) {
      c.beginPath();
      c.moveTo(-58, y);
      c.lineTo(62, y + 1);
      line(c, '#9a6a3a', 1, 0.35);
    }
  });
  board();
  line(c, EARTH_LINE, 2.6);
  c.font = `700 15px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#5a3418';
  c.fillText(text, -4, -69);
  // it stands in the grass, with a couple of flowers come up beside it
  for (const [x, kind, size] of [
    [-11, 3, 0.95],
    [9, 4, 0.8],
  ]) {
    c.save();
    c.translate(x, 2);
    c.scale(size, size);
    drawFlower(c, kind, seeded(70 + kind));
    c.restore();
  }
  melt(c, [0, -5], [0, 1]);
  drawFoot(c, 0, 22, seeded(43));
  behind(c, () => glow(c, 0, 1, 34, '#173d1f', 0.35, 6));
}

// Sunny's gate at the end of the path: a wooden arch wound with vines and sunflowers, and a sign hanging
// from it; (0, 0) is the middle of its foot.
export function drawGate(c: Ctx, text: string) {
  const half = 62,
    top = -176;
  // the arch: two posts and a curve, in wood
  const arch = () => {
    c.beginPath();
    c.moveTo(-half, 0);
    c.lineTo(-half, top + 50);
    c.bezierCurveTo(-half, top - 8, half, top - 8, half, top + 50);
    c.lineTo(half, 0);
  };
  // a vine winding round it from either foot to the top: at(u) is the middle of the wood there, and the vine
  // swings from one edge of it to the other
  const turns = 4,
    post = 0.61, // how much of the way is the straight post
    at = (u: number): Pt => {
      if (u < post) return [half, ((top + 50) * u) / post];
      const t = ((u - post) / (1 - post)) * 0.5,
        s = 1 - t;
      return [
        half * (s ** 3 + 3 * s * s * t - 3 * s * t * t - t ** 3),
        (top + 50) * (s ** 3 + t ** 3) + (top - 8) * 3 * s * t,
      ];
    },
    vine = (u: number): Pt => {
      const [x, y] = at(u),
        [x1, y1] = at(u + 0.004),
        out = (Math.sin(u * TAU * turns) * 9) / Math.hypot(x1 - x, y1 - y);
      return [x - (y1 - y) * out, y + (x1 - x) * out];
    },
    // the turns that go in front of the wood, or the ones behind it
    winding = (front: boolean) => {
      for (const side of [-1, 1])
        for (let k = front ? 0 : 0.5; k < turns; k++) {
          c.beginPath();
          for (let i = -8; i <= 8; i++) {
            const [x, y] = vine(Math.min(1, Math.max(0, (k + i / 32) / turns)));
            c.lineTo(x * side, y);
          }
          line(c, '#3f8a3a', 3.2);
        }
    };
  winding(false);
  arch();
  line(c, EARTH_LINE, 15);
  arch();
  line(c, '#c08a55', 10);
  c.save();
  c.translate(-2, -1);
  arch();
  line(c, '#e6b880', 3, 0.8);
  c.restore();
  winding(true);
  // a leaf wherever it comes round an edge
  const rand = seeded(47);
  for (const side of [-1, 1])
    for (let i = 0; i < turns * 2 - 1; i++) {
      const [x, y] = vine((0.25 + i * 0.5) / turns),
        outward = i % 2 ? Math.PI + 0.5 : -0.5,
        turn = outward + (rand() - 0.5) * 0.5;
      leaf(c, x * side, y, 12 + rand() * 3, 5, side > 0 ? turn : Math.PI - turn);
      c.fillStyle = mix('#6fcd4c', '#4fae3f', rand());
      c.fill();
      line(c, LEAF_LINE, 1.5);
    }
  // three sunflowers on the arch: Sunny's family, all in a much better mood
  for (const [x, y, s] of [
    [-34, top + 18, 0.85],
    [0, top + 6, 1.05],
    [34, top + 18, 0.85],
  ] as const) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      leaf(c, x + Math.cos(a) * 8 * s, y + Math.sin(a) * 8 * s, 13 * s, 5 * s, a);
      c.fillStyle = i % 2 ? '#ffd23f' : '#ffbf2e';
      c.fill();
      line(c, '#c9780c', 1.3);
    }
    circle(c, x, y, 8.5 * s);
    c.fillStyle = radial(c, x - 2, y - 2, 9 * s, ['#a8743f', '#6b3f1c']);
    c.fill();
    line(c, '#3f2410', 1.6);
    drawFace(c, x, y + 0.5, 0.34 * s, 'happy');
  }
  // the hanging sign
  for (const x of [-34, 34]) {
    c.beginPath();
    c.moveTo(x * 0.8, top + 24);
    c.lineTo(x, top + 46);
    line(c, '#6b4423', 1.6);
  }
  const board = () => roundRect(c, -56, top + 44, 112, 26, 7);
  board();
  c.fillStyle = linear(c, 0, top + 44, 0, top + 70, ['#fff3c4', '#f5d77a']);
  c.fill();
  board();
  line(c, EARTH_LINE, 2.4);
  c.font = `700 12px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#8a4f12';
  c.fillText(text, 0, top + 57.5);
  melt(c, [0, -7], [0, -1]);
  for (const side of [-1, 1]) drawFoot(c, side * half, 26, seeded(48 + side));
  behind(c, () => glow(c, 0, 2, half + 30, '#173d1f', 0.35, 8));
}

// The flower a grumpy plant turns into once cheered up, smiling; (0, 0) is where its stem meets the ground.
function drawBloom(c: Ctx, kind: number) {
  const colours = [
    ['#ffb3c7', '#ff7aa2', '#d94c7a'], // pink
    ['#fff09a', '#ffd23f', '#d99a1a'], // yellow
    ['#d8c4ff', '#b48cff', '#7f5ad2'], // lilac
  ][kind];
  c.beginPath();
  c.moveTo(0, 1);
  c.quadraticCurveTo(-3, -16, 0, -30);
  line(c, LEAF_LINE, 5);
  c.beginPath();
  c.moveTo(0, 1);
  c.quadraticCurveTo(-3, -16, 0, -30);
  line(c, '#5fbf4d', 2.6);
  for (const [y, side] of [
    [-10, -1],
    [-17, 1],
  ] as const) {
    leaf(c, 0, y, 13, 4.6, side > 0 ? -0.5 : Math.PI + 0.5);
    c.fillStyle = linear(c, -13, y, 13, y, ['#9be36b', '#58b548']);
    c.fill();
    line(c, LEAF_LINE, 1.6);
  }
  const cx = 0,
    cy = -40;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU - Math.PI / 2;
    ellipse(c, cx + Math.cos(a) * 9.5, cy + Math.sin(a) * 9.5, 7.6, 5.4, a);
    c.fillStyle = radial(c, cx, cy, 18, [colours[0], colours[1]]);
    c.fill();
    line(c, colours[2], 1.6);
  }
  circle(c, cx, cy, 8.5);
  c.fillStyle = radial(c, cx - 2, cy - 2, 9, ['#fff6c8', '#ffd23f', '#f0a020']);
  c.fill();
  line(c, '#b0700f', 1.6);
  drawFace(c, cx, cy + 1, 0.3, 'joy');
}

// ---- the landscape behind the stage, as strips that repeat ----

const FAR: Span = { x0: 0, x1: FAR_P, loops: true };
const MEADOW: Span = { x0: 0, x1: MEADOW_P, loops: true };
const MEADOW_TOP = 352; // the tops of its bushes stay below this
const meadowY = (x: number) => 404 - 22 * wave(x, MEADOW_P, 1, 3.2) - 9 * wave(x, MEADOW_P, 3, 1.6);

const MEADOW_BUSHES = [
  [96, 13],
  [118, 18],
  [143, 12],
  [430, 12],
  [452, 16],
  [770, 14],
  [794, 19],
  [822, 15],
  [842, 10],
] as const;
const MEADOW_FLOWERS: readonly Patch[] = [
  [60, 34, 40, '#ffffff'],
  [214, 22, 26, '#ffe680'],
  [300, 46, 44, '#ff9ec2'],
  [452, 30, 34, '#ffffff'],
  [560, 50, 40, '#c7a9ff'],
  [668, 24, 30, '#ffe680'],
  [790, 48, 46, '#ffffff'],
  [884, 26, 28, '#ff9ec2'],
  [976, 52, 36, '#ffe680'],
];

// A picket fence, a strip that repeats; the posts stand on the ground line.
function drawFence(c: Ctx) {
  const post = '#f1e8cc',
    shade = '#cfc29b';
  for (const y of [441, 455]) {
    c.fillStyle = shade;
    c.fillRect(0, y + 3, FENCE_P, 2.5);
    c.fillStyle = post;
    c.fillRect(0, y, FENCE_P, 3.5);
  }
  for (let x = 4; x < FENCE_P; x += 20) {
    const top = 431 + wave(x, FENCE_P, 6) * 2,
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
}

// Pip's cottage, by the start of the path; (0, 0) is the middle of its doorstep.
function drawCottage(c: Ctx) {
  glow(c, 0, 2, 110, '#173d1f', 0.3, 10);
  // walls
  roundRect(c, -66, -84, 132, 84, 6);
  c.fillStyle = linear(c, 0, -84, 0, 0, ['#fff8e6', '#f3e2bd']);
  c.fill();
  line(c, EARTH_LINE, 2.6);
  // timber at the corners
  for (const x of [-66, 66]) {
    roundRect(c, x - 4, -84, 8, 84, 2);
    c.fillStyle = '#b5824f';
    c.fill();
    line(c, EARTH_LINE, 1.6);
  }
  // a round green door and two windows with flower boxes
  const door = () => {
    c.beginPath();
    c.moveTo(-17, 0);
    c.lineTo(-17, -36);
    c.arc(0, -36, 17, Math.PI, 0);
    c.lineTo(17, 0);
    c.closePath();
  };
  door();
  c.fillStyle = linear(c, -17, 0, 17, 0, ['#6fcd4c', '#3f9d3a']);
  c.fill();
  door();
  line(c, LEAF_LINE, 2.6);
  circle(c, 9, -24, 2.4);
  c.fillStyle = '#ffd23f';
  c.fill();
  for (const x of [-45, 45]) {
    roundRect(c, x - 13, -66, 26, 24, 5);
    c.fillStyle = radial(c, x - 4, -58, 20, ['#fffbe0', '#ffe9a0', '#f5c96a']);
    c.fill();
    line(c, EARTH_LINE, 2);
    c.beginPath();
    c.moveTo(x, -66);
    c.lineTo(x, -42);
    c.moveTo(x - 13, -54);
    c.lineTo(x + 13, -54);
    line(c, EARTH_LINE, 1.4);
    roundRect(c, x - 15, -42, 30, 7, 2);
    c.fillStyle = '#c96a3a';
    c.fill();
    line(c, EARTH_LINE, 1.4);
    for (let i = 0; i < 4; i++) {
      circle(c, x - 11 + i * 7.3, -44, 3);
      c.fillStyle = ['#ff8fb1', '#ffd23f', '#ffffff', '#ff8fb1'][i];
      c.fill();
    }
  }
  // a chimney behind the roof
  c.beginPath();
  c.rect(33, -162, 18, 50);
  c.fillStyle = linear(c, 33, 0, 51, 0, ['#e08a72', '#b85a46']);
  c.fill();
  line(c, EARTH_LINE, 2.4);
  roundRect(c, 29.5, -167, 25, 8, 3);
  c.fillStyle = linear(c, 30, 0, 55, 0, ['#f0a68c', '#c96a58']);
  c.fill();
  line(c, EARTH_LINE, 2.4);
  // the roof, round as a loaf
  const roof = () => {
    c.beginPath();
    c.moveTo(-82, -78);
    c.quadraticCurveTo(-60, -140, 0, -146);
    c.quadraticCurveTo(60, -140, 82, -78);
    c.quadraticCurveTo(0, -88, -82, -78);
    c.closePath();
  };
  roof();
  c.fillStyle = linear(c, 0, -146, 0, -78, ['#ee9a6a', '#d9714a', '#b8552e']);
  c.fill();
  inside(c, roof, () => {
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(-80, -86 - i * 10);
      c.quadraticCurveTo(0, -96 - i * 10, 80, -86 - i * 10);
      line(c, '#9a4426', 1.4, 0.4);
    }
    glow(c, -30, -128, 50, '#ffffff', 0.25, 14);
  });
  roof();
  line(c, EARTH_LINE, 2.6);
  // the kettle is on
  for (const [x, y, r] of [
    [44, -176, 7],
    [50, -189, 10],
    [59, -206, 13],
  ])
    glow(c, x, y, r * 1.5, '#ffffff', 0.75);
}

// A patch of sunflowers behind the fence, nodding in the sun: Sunny's meadow must be near. They are scenery,
// so they have no outlines and no faces. (0, 0) is the middle of their feet.
function drawSunflowers(c: Ctx) {
  for (const [x, h, size, lean] of [
    [-30, 92, 0.8, -8],
    [34, 100, 0.86, 8],
    [2, 124, 1, 3],
  ]) {
    const top: Pt = [x + lean, -h];
    brush(c, [x, 6], [x - lean * 0.6, -h * 0.5], top, taper(6, 4));
    c.fillStyle = linear(c, x - 3, 0, x + 3, 0, ['#7fcf5c', '#4a9e42']);
    c.fill();
    for (const [up, side] of [
      [0.3, -1],
      [0.46, 1],
      [0.62, -1],
    ]) {
      leaf(c, x + lean * up * 0.4, -h * up, 22 * size, 8 * size, side > 0 ? -0.35 : Math.PI + 0.35, 0.45);
      c.fillStyle = linear(c, x - 22, 0, x + 22, 0, ['#8ad765', '#55ab4a']);
      c.fill();
    }
    for (const [n, long, wide, turn, lit, deep] of [
      [13, 17, 5.4, 0.24, '#f7bb3a', '#ee9f26'],
      [13, 15, 5, 0, '#ffe27a', '#ffc93c'],
    ] as const)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + turn;
        leaf(
          c,
          top[0] + Math.cos(a) * 7 * size,
          top[1] + Math.sin(a) * 7 * size,
          long * size,
          wide * size,
          a,
        );
        c.fillStyle = i % 2 ? lit : mix(lit, deep, 0.5);
        c.fill();
      }
    circle(c, ...top, 9.5 * size);
    c.fillStyle = radial(c, ...top, 10 * size, ['#b98350', '#8a5a30', '#6d4423'], top[0] - 3, top[1] - 3);
    c.fill();
  }
  // the morning air in front of them keeps them behind what Pip has to look out for
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(222,244,214,0.2)';
  c.fillRect(-65, -152, 130, 160);
  c.globalCompositeOperation = 'source-over';
}

// The ground, from end to end: a strip that repeats, the edge of a pit, and every pit a stage has.
export function bakeStageGround(
  scene: Scene,
  name: string,
  pits: Iterable<number>,
  look: GroundLook,
  over?: (c: Ctx) => void,
) {
  const tall = GROUND_BOTTOM - GROUND_TOP;
  // A tiling strip repeats up and down too: when the camera zooms (the title's opening, a hit's punch), its
  // top edge can pick up a sliver of its bottom row, a dark line along the grass. The bottom rows are below
  // the screen anyway, so they are left empty.
  bake(scene, `${name}-ground`, TILE, tall, 0, -GROUND_TOP, (c) => {
    drawGround(c, { x0: 0, x1: TILE, loops: true }, seeded(3), look);
    over?.(c);
    c.clearRect(0, GROUND_BOTTOM - 2, TILE, 2);
  });
  bake(scene, `${name}-ground-end`, 40, tall, 22, -GROUND_TOP, (c) => drawGroundEnd(c, look));
  for (const w of pits)
    bake(
      scene,
      `${name}-pit-${w}`,
      w,
      tall,
      0,
      -GROUND_TOP,
      (c) => drawPit(c, w, seeded(33), look),
      sharpest(w),
    );
}

// Sunny far away over the hills, still grumpy: pale and hazy like everything that far, but his own colours.
function drawFarSunny(c: Ctx) {
  const haze = (col: string) => mix(col, '#cfe4f3', 0.35);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(-6, -60, 2, -118);
  line(c, haze('#3f8a3a'), 9);
  leaf(c, -2, -40, 30, 11, Math.PI + 0.45);
  c.fillStyle = haze('#5fbf4d');
  c.fill();
  leaf(c, 0, -62, 26, 10, -0.45);
  c.fill();
  const cx = 2,
    cy = -150,
    R = 34;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    leaf(c, cx + Math.cos(a) * R * 0.75, cy + Math.sin(a) * R * 0.75, 30, 11, a);
    c.fillStyle = haze(i % 2 ? '#ffd23f' : '#ffb52e');
    c.fill();
  }
  circle(c, cx, cy, R * 0.72);
  c.fillStyle = radial(c, cx - 6, cy - 6, R, [haze('#a8743f'), haze('#6b3f1c')]);
  c.fill();
  c.globalAlpha = 0.75;
  drawFace(c, cx, cy + 2, 0.9, 'angry');
  c.globalAlpha = 1;
}

export function bakeStage(scene: Scene) {
  const sizes = layoutSizes(STAGES[SUNFLOWER.stage]);
  bakeStageGround(scene, 'stage', sizes.pits, GARDEN_GROUND);
  bake(scene, 'stage-log', 80, 50, 4, 44, (c) => drawLog(c, 70, 30));
  bake(scene, 'stage-thorns', 92, 46, 10, 38, (c) => drawThorns(c, 72));
  bake(scene, 'stage-sign', 130, 104, 64, 96, (c) => drawSign(c, SUNFLOWER.sign));
  bake(scene, 'stage-gate', 190, 212, 95, 204, (c) => drawGate(c, SUNFLOWER.gate));
  for (let i = 0; i < BLOOMS; i++) bake(scene, `stage-bloom-${i}`, 44, 62, 22, 58, (c) => drawBloom(c, i));
  // leaf pads (the arena's, baked again so they sit on the stage's own atlas page with their stalks), in
  // every width a stage uses, and a stalk for every height they stand at
  for (const w of sizes.pads)
    bake(scene, `stage-pad-${w}`, w + 44, 48, w / 2 + 20, 15, (c) => drawLeafPlatform(c, w));
  for (const drop of sizes.stalks)
    bake(scene, `stage-stalk-${drop}`, 76, drop + 8, 38, 2, (c) => drawStalk(c, drop, drop % 2 ? 12 : -10));
  bake(scene, 'stage-pad-shadow', 180, 20, 90, 10, (c) => glow(c, 0, 0, 86, '#173d1f', 0.32, 8), SOFT);

  const tall = GROUND - LAND_TOP;
  bake(scene, 'stage-mountains', FAR_P, tall, 0, -LAND_TOP, (c) => drawMountains(c, FAR), SOFT);
  bake(
    scene,
    'stage-far',
    FAR_P,
    tall,
    0,
    -LAND_TOP,
    (c) =>
      drawFarHills(c, FAR, [
        [300, '#e8806a'],
        [1180, '#7aa8e8'],
        [1560, '#e8b36a'],
      ]),
    SOFT,
  );
  bake(scene, 'stage-meadow', MEADOW_P, GROUND - MEADOW_TOP, 0, -MEADOW_TOP, (c) =>
    drawHillside(c, meadowY, MEADOW, MEADOW_BUSHES, MEADOW_FLOWERS),
  );
  bake(scene, 'stage-fence', FENCE_P, GROUND + 4 - 428, 0, -428, drawFence);
  bake(scene, 'stage-cottage', 200, 232, 100, 222, drawCottage);
  for (let i = 0; i < HEDGES; i++)
    bake(scene, `stage-hedge-${i}`, 150, 70, 75, 64, (c) =>
      drawHedge(c, 0, 0, 120 - i * 20, 40 - i * 6, seeded(80 + i), i ? '#ff9fc0' : '#ffffff'),
    );
  bake(scene, 'stage-sunflowers', 130, 160, 65, 152, drawSunflowers);
  bake(scene, 'stage-far-sunny', 90, 200, 45, 196, drawFarSunny, SOFT);
  bake(
    scene,
    'stage-front-grass',
    TILE,
    70,
    0,
    70,
    (c) =>
      drawFrontGrass(
        c,
        { x0: 0, x1: TILE, loops: true },
        seeded(92),
        FRONT_GRASS,
        (x) => Math.max(0, wave(x, TILE, 3)) * 14,
      ),
    SOFT,
  );
}
