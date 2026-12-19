// The ground everything stands on, for every arena and stage: soil under a thick drape of turf, the edges of
// a pit and the pit itself, and the out-of-focus grass along the bottom of the screen. What colours it is a
// GroundLook, so each place has the same ground in its own light. The turf hangs in round lobes, and its line
// is the one soft edge that runs the whole way along the screen, so nothing on it may look like teeth.
import { GROUND, H } from '../../../config';
import { EARTH_LINE, mix, rgba } from '../../art/color';
import {
  across,
  addBlade,
  blade,
  brush,
  ellipse,
  glow,
  inside,
  line,
  linear,
  lobe,
  lobeRow,
  lobes,
  melt,
  radial,
  seeded,
  taper,
  volume,
  wave,
  type Ctx,
  type Pt,
  type Span,
} from '../../art/draw';

export const TILE = 960; // a ground strip repeats every TILE pixels
export const GROUND_TOP = GROUND - 30; // the top of the ground's part: the tallest blade stays below it
export const GROUND_BOTTOM = H + 24; // ...and its bottom, below the screen so a shake never shows its edge
export const ROOTS = GROUND + 1; // clumps of grass and flowers grow from here, just inside the turf

// The colours of a place's ground.
export interface GroundLook {
  soil: readonly [string, string, string];
  seam: string; // the layers in the earth
  specks: readonly [string, string];
  stone: readonly [string, string, string];
  root: string;
  shade: string; // every shadow on it
  blades: readonly [string, string, string, string];
  turf: readonly [string, string, string];
  turfLit: string;
  turfEdge: string;
  turfTop: string;
  pit: readonly [string, string, string]; // its far wall, going down into the dark
}
export const GARDEN_GROUND: GroundLook = {
  soil: ['#b5733f', '#8f5632', '#663b23'],
  seam: '#472814',
  specks: ['#dea56c', '#482814'],
  stone: ['#e6d8c4', '#a8937d', '#7d6855'],
  root: '#e2c08c',
  shade: '#2b1408',
  blades: ['#58b947', '#6fcd4c', '#48a640', '#8ade5c'],
  turf: ['#a6ec6c', '#74d04e', '#4dae3d'],
  turfLit: '#c8f68e',
  turfEdge: '#2a8038',
  turfTop: '#e0fba2',
  pit: ['#7a4a2c', '#42260f', '#1a0d06'],
};

const HEM = GROUND + 7; // where the turf's lobes start to hang
const capTop = (x: number) => GROUND - 5 + wave(x, TILE, 7) * 1.6 + wave(x, TILE, 20, 1) * 1.1;

function pebble(c: Ctx, x: number, y: number, rx: number, ry: number, rot: number, look: GroundLook) {
  glow(c, x + 1, y + ry * 0.9, rx * 1.3, look.shade, 0.4, ry * 0.7);
  ellipse(c, x, y, rx, ry, rot);
  c.fillStyle = radial(c, x, y, rx * 1.3, look.stone, x - rx * 0.4, y - ry * 0.5);
  c.fill();
}

function drawSoil(c: Ctx, s: Span, rand: () => number, look: GroundLook) {
  const wide = s.x1 - s.x0;
  c.fillStyle = linear(c, 0, GROUND, 0, H, look.soil);
  c.fillRect(s.x0, GROUND + 2, wide, GROUND_BOTTOM - GROUND);
  // layers in the earth
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    for (let x = s.x0; x <= s.x1; x += 6) c.lineTo(x, GROUND + 30 + i * 11 + wave(x, TILE, 8, i * 1.7) * 4);
    line(c, look.seam, 2 + (i % 2), 0.2);
  }
  for (let i = 0; i < 120; i++) {
    const x = s.x0 + rand() * wide,
      y = GROUND + 20 + rand() * 52,
      r = 1.2 + rand() * 2.2,
      rot = rand() * 3;
    across(
      s,
      (dx) => {
        ellipse(c, x + dx, y, r, r * 0.6, rot);
        c.fillStyle = rgba(look.specks[i % 2], 0.4);
        c.fill();
      },
      x,
      6,
    );
  }
  for (let i = 0; i < 16; i++) {
    const x = s.x0 + ((i + 0.15 + rand() * 0.6) / 16) * wide,
      y = GROUND + 32 + rand() * 32,
      rx = 5 + rand() * 7,
      ry = rx * (0.6 + rand() * 0.2),
      rot = (rand() - 0.5) * 0.5;
    across(s, (dx) => pebble(c, x + dx, y, rx, ry, rot, look), x, 20);
  }
  // roots feeling their way down from the turf, each with one that branches off it
  for (let i = 0; i < 11; i++) {
    const x = s.x0 + ((i + 0.2 + rand() * 0.6) / 11) * wide,
      y = GROUND + 12,
      len = 20 + rand() * 16,
      sway = (rand() < 0.5 ? -1 : 1) * (5 + rand() * 7);
    across(s, (dx) => {
      c.fillStyle = rgba(look.root, 0.5);
      brush(c, [x + dx, y], [x + dx + sway, y + len * 0.5], [x + dx + sway * 0.5, y + len], taper(3.4, 0.8));
      c.fill();
      brush(
        c,
        [x + dx + sway * 0.62, y + len * 0.5],
        [x + dx + sway * 1.1, y + len * 0.62],
        [x + dx + sway * 1.3, y + len * 0.86],
        taper(2, 0.6),
      );
      c.fill();
    });
  }
}

// The turf on top, hanging over the soil.
function drawTurf(c: Ctx, s: Span, rand: () => number, look: GroundLook) {
  const wide = s.x1 - s.x0;
  // blades standing behind its edge, in clumps with short grass between
  for (let x = s.x0; x < s.x1; x += 4 + rand() * 3) {
    const clump = Math.max(0, wave(x, TILE, 13, 0.7) * 0.7 + wave(x, TILE, 5, 2) * 0.5),
      h = 6 + clump * clump * 11 + rand() * 3,
      lean = (rand() - 0.5) * 6,
      fill = look.blades[Math.floor(rand() * look.blades.length)];
    across(
      s,
      (dx) => {
        blade(c, x + dx, capTop(x) + 4, h, 3.8, lean);
        c.fillStyle = fill;
        c.fill();
      },
      x,
      12,
    );
  }
  // it runs a little past both ends: if it loops, by the lobe that comes next there
  const past = s.loops ? 0 : 12,
    row = lobeRow(wide + past * 2, rand, [20, 36], [8, 14]),
    before = s.loops ? row.slice(-1) : [],
    after = s.loops ? row.slice(0, 1) : [],
    from = s.x0 - past - (before[0]?.[0] ?? 0),
    to = s.x1 + past + (after[0]?.[0] ?? 0),
    hem = () => lobes(c, from, HEM, [...before, ...row, ...after]);
  const turf = () => {
    c.beginPath();
    hem();
    for (let x = Math.ceil(to / 4) * 4; x > from - 4; x -= 4) c.lineTo(x, capTop(x));
    c.closePath();
  };
  // its shadow on the soil, the same shape a little lower
  c.save();
  c.translate(2, 6);
  turf();
  c.fillStyle = rgba(look.shade, 0.34);
  c.fill();
  c.restore();
  turf();
  c.fillStyle = linear(c, 0, GROUND - 6, 0, GROUND + 22, look.turf);
  c.fill();
  inside(c, turf, () => {
    // it turns under along its hem
    c.beginPath();
    hem();
    line(c, look.turfEdge, 10, 0.2);
    c.beginPath();
    hem();
    line(c, look.turfEdge, 6, 0.2);
    // a few blades catching the light
    c.beginPath();
    for (let i = 0; i < 84; i++) {
      const x = s.x0 + ((i + rand() * 0.8) / 84) * wide,
        y = capTop(x) + 8 + rand() * 9,
        h = 4.5 + rand() * 3.5,
        n = 1 + Math.floor(rand() * 3);
      across(
        s,
        (dx) => {
          for (let k = 0; k < n; k++)
            addBlade(c, x + dx + k * 3, y, h - k, 1.9, (k - (n - 1) / 2) * 2.2 + 0.6);
        },
        x,
        12,
      );
    }
    c.fillStyle = rgba(look.turfLit, 0.62);
    c.fill();
  });
  c.beginPath();
  hem();
  line(c, look.turfEdge, 2.4);
  c.beginPath();
  for (let x = Math.floor(from / 4) * 4; x < to + 4; x += 4) c.lineTo(x, capTop(x) + 1);
  line(c, look.turfTop, 2, 0.9);
}

// What the light does to the soil: the turf keeps it off what is right under it, and it fades toward the
// bottom of the screen.
function shadeSoil(c: Ctx, x: number, wide: number, look: GroundLook) {
  c.fillStyle = linear(c, 0, GROUND + 8, 0, GROUND + 34, [rgba(look.shade, 0.5), rgba(look.shade, 0)]);
  c.fillRect(x, GROUND + 8, wide, 26);
  c.fillStyle = linear(c, 0, H - 26, 0, H, [rgba(look.shade, 0), rgba(look.shade, 0.4)]);
  c.fillRect(x, H - 26, wide, GROUND_BOTTOM - H + 26);
}

// A stretch of ground: a strip that loops, or one the width of an arena.
export function drawGround(c: Ctx, s: Span, rand: () => number, look: GroundLook = GARDEN_GROUND) {
  drawSoil(c, s, rand, look);
  shadeSoil(c, s.x0, s.x1 - s.x0, look);
  drawTurf(c, s, rand, look);
}

// The right-hand end of a stretch of ground, where a pit begins; (0, 0) is the corner of the ground there.
// The left-hand end is the same part, flipped. It draws only the edge, so the strip's own turf and soil run
// right up to it: the turf folding over the corner, and the cut face of the soil below.
export function drawGroundEnd(c: Ctx, look: GroundLook = GARDEN_GROUND) {
  const edge = (y: number) => 4.5 + 2 * Math.sin((y - GROUND) * 0.075 + 0.4);
  const face = () => {
    c.beginPath();
    c.moveTo(-22, GROUND + 4);
    for (let y = GROUND + 4; y <= GROUND_BOTTOM; y += 2) c.lineTo(edge(y), y);
    c.lineTo(-22, GROUND_BOTTOM);
    c.closePath();
  };
  inside(c, face, () => {
    c.fillStyle = linear(c, 0, GROUND, 0, H, look.soil);
    c.fillRect(-22, GROUND, 40, GROUND_BOTTOM - GROUND);
    shadeSoil(c, -22, 40, look);
    // it turns away from the light
    c.fillStyle = linear(c, -22, 0, 7, 0, [
      rgba(look.shade, 0),
      rgba(look.shade, 0.16),
      rgba(look.shade, 0.62),
    ]);
    c.fillRect(-22, GROUND, 40, GROUND_BOTTOM - GROUND);
  });
  // the turf folds over the corner in two lobes, the outer one hanging lower
  const top = capTop(0),
    hem = () => {
      c.moveTo(-3, top);
      c.bezierCurveTo(6, top, 11, GROUND + 1, 11, GROUND + 10);
      c.bezierCurveTo(11, GROUND + 24, -1, GROUND + 25, -3.5, GROUND + 13);
      c.bezierCurveTo(-6, GROUND + 21, -17, GROUND + 22, -21, GROUND + 8);
    },
    lip = () => {
      c.beginPath();
      hem();
      c.lineTo(-22, GROUND + 4);
      c.lineTo(-22, top);
      c.closePath();
    };
  c.save();
  c.beginPath();
  c.rect(-22, GROUND, 22 + edge(GROUND + 22), 50);
  c.clip();
  c.translate(0, 6);
  lip();
  c.fillStyle = rgba(look.shade, 0.34);
  c.fill();
  c.restore();
  lip();
  c.fillStyle = linear(c, 0, GROUND - 6, 0, GROUND + 22, look.turf);
  c.fill();
  inside(c, lip, () => {
    c.beginPath();
    hem();
    line(c, look.turfEdge, 9, 0.28);
  });
  c.beginPath();
  hem();
  line(c, look.turfEdge, 2.4);
  c.beginPath();
  c.moveTo(-22, top + 1);
  c.lineTo(-4, top + 1);
  c.bezierCurveTo(4, top + 1, 8, GROUND + 1, 8.6, GROUND + 7);
  line(c, look.turfTop, 2, 0.85);
  melt(c, [-12, 0], [-22, 0]); // its left end runs into the strip's own turf
}

// Looking into a pit w wide, from x = 0: the turf along its far side, in shade, and the far wall going down
// into the dark.
export function drawPit(c: Ctx, w: number, rand: () => number, look: GroundLook = GARDEN_GROUND) {
  c.fillStyle = linear(c, 0, GROUND, 0, GROUND_BOTTOM - 14, look.pit);
  c.fillRect(0, GROUND, w, GROUND_BOTTOM - GROUND);
  for (let i = 0; i < 2; i++) {
    c.beginPath();
    for (let x = 0; x <= w; x += 4) c.lineTo(x, GROUND + 30 + i * 12 + wave(x, 150, 1, i * 2) * 3);
    line(c, look.pit[2], 2, 0.35);
  }
  for (let i = 0; i < w / 14; i++) {
    const r = 1.4 + rand() * 2;
    ellipse(c, rand() * w, GROUND + 22 + rand() * 34, r, r * 0.6, rand() * 3);
    c.fillStyle = rgba(look.specks[i % 2], 0.22);
    c.fill();
  }
  // the near edges keep the light off its sides
  for (const [x0, x1] of [
    [0, 34],
    [w, w - 34],
  ]) {
    c.fillStyle = linear(c, x0, 0, x1, 0, [rgba(look.pit[2], 0.75), rgba(look.pit[2], 0)]);
    c.fillRect(Math.min(x0, x1), GROUND, 34, GROUND_BOTTOM - GROUND);
  }
  const shaded = look.turf.map((t) => mix(t, look.pit[1], 0.34)),
    row = lobeRow(w + 16, rand, [13, 22], [4, 7]),
    hem = () => lobes(c, -8, GROUND + 4, row),
    turf = () => {
      c.beginPath();
      hem();
      for (let x = w + 8; x >= -8; x -= 4) c.lineTo(x, capTop(x) + 1);
      c.closePath();
    };
  for (let x = 2; x < w; x += 5 + rand() * 4) {
    blade(c, x, GROUND, 8 + rand() * 4, 3.6, (rand() - 0.5) * 5);
    c.fillStyle = mix(look.blades[0], look.pit[1], 0.3);
    c.fill();
  }
  c.save();
  c.translate(0, 6);
  turf();
  c.fillStyle = rgba(look.pit[2], 0.5);
  c.fill();
  c.restore();
  turf();
  c.fillStyle = linear(c, 0, GROUND - 6, 0, GROUND + 12, shaded);
  c.fill();
  c.beginPath();
  hem();
  line(c, mix(look.turfEdge, look.pit[1], 0.4), 1.8);
}

// A cushion of moss lying along a line from x0 to x1 and hanging from it in round lobes (or, with up, growing
// up from it): one soft shape lit from above, never a heap of dots. thick(u) is how deep it is at each point
// along it (0 to 1).
export function moss(
  c: Ctx,
  look: GroundLook,
  x0: number,
  x1: number,
  along: (x: number) => number,
  thick: (u: number) => number,
  seed: number,
  o: {
    up?: boolean;
    wide?: readonly [number, number]; // how wide its lobes are
    colors?: readonly string[]; // from the light down into the shade
    edge?: string | null; // far from the fight it has no line round it
  } = {},
) {
  const { up = false, wide = [9, 17], colors = look.turf, edge = look.turfEdge } = o,
    dir = up ? -1 : 1,
    hem: Pt[] = [];
  const u = (x: number) => (x - x0) / (x1 - x0);
  let x = x0;
  for (const [w, d] of lobeRow(x1 - x0, seeded(seed), wide, [0.34, 0.62])) {
    // a lobe is only as deep as suits its width: any deeper and it is a finger
    for (const [dx, dy] of lobe([w, Math.min(d * w, thick(u(x + w / 2)) * 0.6)]))
      hem.push([x + dx, along(x + dx) + dir * (dy + 0.45 * thick(u(x + dx)))]);
    x += w;
  }
  const shape = () => {
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const px = x0 + ((x1 - x0) * i) / 40;
        c.lineTo(px, along(px) - dir * thick(i / 40) * (up ? 0 : 0.28)); // it puffs up over what it lies on
      }
      for (let i = hem.length - 1; i >= 0; i--) c.lineTo(...hem[i]);
      c.closePath();
    },
    rim = () => {
      c.beginPath();
      for (const p of hem) c.lineTo(...p);
    },
    ys = hem.map((p) => p[1]),
    far = up ? Math.min(...ys) : Math.max(...ys),
    near = up ? Math.max(...ys.map((_, i) => along(hem[i][0]))) : Math.min(...hem.map((p) => along(p[0])));
  if (!up && edge) {
    // the shade it throws on what it hangs over
    c.save();
    c.translate(1, 3);
    shape();
    c.fillStyle = rgba(look.shade, 0.35);
    c.fill();
    c.restore();
  }
  shape();
  c.fillStyle = linear(c, 0, Math.min(near, far), 0, Math.max(near, far), [...colors]);
  c.fill();
  if (!edge) return;
  inside(c, shape, () => {
    rim();
    line(c, up ? colors[0] : edge, 5, up ? 0.5 : 0.24);
  });
  rim();
  line(c, edge, 1.9);
}
// How thick a cushion is along its length: rounded off at both ends.
export const cushion = (most: number) => (u: number) =>
  most * Math.sin(Math.min(1, Math.max(0, u)) * Math.PI) ** 0.5;

// Grass growing up over the foot of something, so it stands in the ground and not on a line.
export function drawFoot(
  c: Ctx,
  x: number,
  w: number,
  rand: () => number,
  [dark, light]: readonly string[] = GARDEN_GROUND.blades,
) {
  const n = Math.max(3, Math.round(w / 3.4));
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1) - 0.5) * 2,
      colour = i % 2 ? light : dark;
    blade(c, x + (u * w) / 2, 4, 7 + rand() * 5 + Math.abs(u) * 2, 4, u * 3 + (rand() - 0.5) * 3);
    c.fillStyle = linear(c, 0, -3, 0, 4, [colour, rgba(colour, 0)]);
    c.fill();
  }
}

// What pushed-up earth is made of.
export interface SoilLook {
  readonly fill: readonly [string, string];
  readonly specks: readonly [string, string];
  readonly pen: string;
}
export const GARDEN_SOIL: SoilLook = {
  fill: ['#c48a56', '#8a5530'],
  specks: ['rgba(232,180,128,0.6)', 'rgba(74,42,20,0.45)'],
  pen: EARTH_LINE,
};
// A heap of it with its base on y = 0. It comes up out of the ground, so its line runs over the top of it and
// fades at the foot.
export function drawMound(c: Ctx, w: number, h: number, rand: () => number, soil: SoilLook) {
  const over = () => {
      c.beginPath();
      c.moveTo(-w / 2, 4);
      c.bezierCurveTo(-w * 0.36, 0, -w * 0.3, -h, 0, -h);
      c.bezierCurveTo(w * 0.3, -h, w * 0.36, 0, w / 2, 4);
    },
    shape = () => {
      over();
      c.closePath();
    };
  volume(c, shape, 0, -h * 0.4, w / 2, h * 0.7, {
    fill: linear(c, 0, -h, 0, 3, soil.fill),
    light: 0.3,
    dark: 0.3,
  });
  inside(c, shape, () => {
    for (let i = 0; i < 6; i++) {
      ellipse(c, (rand() - 0.5) * w * 0.5, -rand() * h * 0.7, 2 + rand() * 3, 1.5 + rand() * 2);
      c.fillStyle = soil.specks[i % 2];
      c.fill();
    }
  });
  over();
  line(c, soil.pen, 3);
  melt(c, [0, -3], [0, 4]);
}

const FRONT_HIGHEST = 64; // the grass in front never gets as far up as the line everyone stands on
// Grass along the bottom of the screen, so near that it is out of focus: clumps fanning out, in two rows.
// Each row is one soft shape in one light, so that no blade has an edge of its own. tall is how much higher
// than usual it grows at x.
export function drawFrontGrass(
  c: Ctx,
  s: Span,
  rand: () => number,
  [foot, footLit, tip, tipLit]: readonly [foot: string, footLit: string, tip: string, tipLit: string],
  tall: (x: number) => number,
) {
  for (const [low, high, size, blur] of [
    [footLit, tipLit, 1.2, 1.5],
    [foot, tip, 0.95, 1],
  ] as const) {
    const blades: (readonly [x: number, half: number, lean: number, h: number])[] = [];
    for (let x = s.x0 + rand() * 16; x < s.x1 - 8; x += 23 + rand() * 17) {
      const n = 4 + Math.floor(rand() * 3),
        most = (22 + rand() * 13 + tall(x)) * size;
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1)) * 2 - 1,
          at = x + u * 9,
          h = Math.min(FRONT_HIGHEST, most * (1 - 0.36 * u * u) * (0.84 + rand() * 0.3)),
          half = 3.4 + rand() * 1.6,
          lean = u * (9 + h * 0.16) + (rand() - 0.5) * 7;
        across(s, (dx) => blades.push([at + dx, half, lean, h]), at, 40);
      }
    }
    // the same blades again and again, the fullest and faintest first: that is their blur
    for (const [fuller, alpha] of [
      [3.2, 0.12],
      [2.1, 0.18],
      [1, 0.32],
      [0, 1],
    ]) {
      const r = fuller * blur;
      c.beginPath();
      for (const [x, half, lean, h] of blades) {
        const side = half + r;
        c.moveTo(x - side, 10);
        c.quadraticCurveTo(x - side + lean * 0.2, -h * 0.55, x + lean - r, -h);
        c.arc(x + lean, -h, r, Math.PI, 0);
        c.quadraticCurveTo(x + side + lean * 0.4, -h * 0.5, x + side, 10);
        c.closePath();
      }
      c.fillStyle = linear(c, 0, 4, 0, -44, [rgba(low, alpha), rgba(high, alpha)]);
      c.fill();
    }
  }
}
