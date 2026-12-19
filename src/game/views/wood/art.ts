// The Mushroom Wood's world, drawn in code like everything else (see README "How it looks"): at dusk, with the
// last warm light low between the trees, far trunks going pale in the haze, giant mushrooms that glow, mossy
// ground, and the canopy overhead. Strips that repeat are drawn so their two ends meet. It is all baked on pages
// of its own the first time the chapter is played (see bakeLate), so nobody waits for it who hasn't got there.
// The weather darkens it further along the stage, so colours here are as they look at dusk.
import type { Scene } from 'phaser';
import { WOOD } from '../../../chapters';
import { GROUND, TAU } from '../../../config';
import { MO_PLATFORMS } from '../../../sim/bosses/mo';
import { STAGES } from '../../../sim/stage/stages';
import { bake, HAZY, SOFT } from '../../art/bake';
import { mix, rgba } from '../../art/color';
import {
  behind,
  blade,
  brush,
  circle,
  ellipse,
  FONT,
  glow,
  inside,
  leaf,
  line,
  linear,
  lobe,
  lobeRow,
  lobes,
  melt,
  radial,
  repeat,
  roundRect,
  seeded,
  sweep,
  swell,
  taper,
  wave,
  type Ctx,
  type Pt,
  type Stops,
} from '../../art/draw';
import { drawFace } from '../../art/face';
import { drawCap, MO_PALETTE, stalkPath } from '../mo/art';
import { bakeMo } from '../mo/bake';
import { drawWholeFace } from '../mo/face';
import { bakeSoil } from '../hazards/art';
import { bakeStageGround, drawLog, drawThorns, layoutSizes, type LogLook } from '../stage/art';
import { cushion, drawFrontGrass, moss, TILE, type GroundLook } from '../world/turf';
import { bakeWoodEnemies } from './enemyArt';

export const FOREST_P = 1920; // the far and middle trees repeat every this many pixels
export const NEAR_P = 1024; // ...the near ones
export const BRUSH_P = 720; // ...the undergrowth
export const CANOPY_P = 960; // ...and the leaves overhead
export const WOOD_BLOOMS = 3;
export const WOOD_DRESS = 6;
export const WOOD_TREES = 3;
export const WOOD_SHROOMS = 3;

const INK = '#1c1238'; // the outline of things in this light
const SHROOM_COLOURS: readonly (readonly [string, string, string, string])[] = [
  ['#c8fbff', '#58cfe8', '#2a7fb8', '#7feaff'], // cyan
  ['#fff2b4', '#f7bd4e', '#c9782a', '#ffdf7a'], // gold
  ['#ffd0f2', '#e87ad0', '#9c3a9e', '#ff9be8'], // pink
];

const MOSS: GroundLook = {
  soil: ['#55406a', '#3c2c54', '#281c3e'],
  seam: '#170f28',
  specks: ['#a08cc8', '#140c24'],
  stone: ['#b2b1cf', '#73729c', '#4c4c74'],
  root: '#93a9ba',
  shade: '#0d0718',
  blades: ['#2f8f78', '#3fa886', '#287a6c', '#58c49a'],
  turf: ['#7fe0ac', '#46b08a', '#2a7f72'],
  turfLit: '#b4fad0',
  turfEdge: '#14524f',
  turfTop: '#d0ffe0',
  pit: ['#2c2148', '#191132', '#0a0618'],
};

const DUSK_LOG: LogLook = {
  bark: ['#98768a', '#664a6c', '#3a2a4c'],
  groove: '#241633',
  cut: ['#f0d9b4', '#c9a888', '#96745f'],
  ring: '#8a6652',
  pen: INK,
  cap: ['#c8fbff', '#58cfe8', '#2a7fb8'],
};

// ---- mushrooms ----

// A mushroom standing on (0, 0), w wide and h tall: a stalk under a round cap, lit from the top left.
export function drawMushroom(
  c: Ctx,
  w: number,
  h: number,
  cap: readonly [string, string, string, string?], // its light, middle and dark
  o: {
    stalk?: readonly [string, string];
    outline?: string | null;
    pen?: number;
    spots?: number;
    spotAlpha?: number;
  } = {},
) {
  const sw = w * 0.5,
    pen = o.pen ?? 2.6,
    outline = o.outline === undefined ? INK : o.outline,
    [stalkLit, stalkDark] = o.stalk ?? ['#fff3da', '#d9c0a0'];
  const stalk = () => {
    c.beginPath();
    c.moveTo(-sw * 0.62, 0);
    c.bezierCurveTo(-sw * 0.72, -h * 0.2, -sw * 0.42, -h * 0.4, -sw * 0.38, -h * 0.62);
    c.lineTo(sw * 0.38, -h * 0.62);
    c.bezierCurveTo(sw * 0.42, -h * 0.4, sw * 0.72, -h * 0.2, sw * 0.62, 0);
    c.quadraticCurveTo(0, h * 0.06, -sw * 0.62, 0);
    c.closePath();
  };
  stalk();
  c.fillStyle = linear(c, -sw * 0.6, 0, sw * 0.6, 0, [stalkLit, stalkDark]);
  c.fill();
  if (outline) {
    stalk();
    line(c, outline, pen);
  }
  // the gills under the cap
  ellipse(c, 0, -h * 0.5, w * 0.46, h * 0.11);
  c.fillStyle = mix(cap[2], '#1c1238', 0.45);
  c.fill();
  const dome = () => {
    c.beginPath();
    c.moveTo(-w / 2, -h * 0.5);
    c.bezierCurveTo(-w / 2, -h * 1.16, w / 2, -h * 1.16, w / 2, -h * 0.5);
    c.quadraticCurveTo(w * 0.51, -h * 0.4, w * 0.3, -h * 0.43);
    c.quadraticCurveTo(0, -h * 0.36, -w * 0.3, -h * 0.43);
    c.quadraticCurveTo(-w * 0.51, -h * 0.4, -w / 2, -h * 0.5);
    c.closePath();
  };
  dome();
  c.fillStyle = radial(c, 0, -h * 0.62, w * 0.72, [cap[0], cap[1], cap[2]], -w * 0.18, -h * 0.84);
  c.fill();
  inside(c, dome, () => {
    glow(c, w * 0.34, -h * 0.46, w * 0.5, mix(cap[2], '#1c1238', 0.3), 0.55, h * 0.3);
    const spots = o.spots ?? 4;
    for (let i = 0; i < spots; i++) {
      const u = (i + 0.5) / spots,
        x = (u - 0.5) * w * 0.82,
        y = -h * (0.62 + 0.3 * Math.sin(u * Math.PI)) + (i % 2) * h * 0.08,
        r = w * (0.058 + (i % 2) * 0.028);
      ellipse(c, x, y, r, r * 0.86);
      c.fillStyle = `rgba(255,255,255,${o.spotAlpha ?? 0.88})`;
      c.fill();
    }
    glow(c, -w * 0.2, -h * 0.86, w * 0.26, '#ffffff', (o.spotAlpha ?? 0.88) * 0.68, h * 0.12);
  });
  if (outline) {
    dome();
    line(c, outline, pen);
  }
}

// A giant mushroom that glows, in a hazy layer: no outlines, and light spilling round it. fade: how far it has
// gone into the dusk. Even the nearest is well faded, or it would be taken for something in the fight.
function glowShroom(c: Ctx, x: number, y: number, h: number, kind: number, fade: number) {
  const [lit, mid, dark, halo] = SHROOM_COLOURS[kind % SHROOM_COLOURS.length],
    w = h * 0.84,
    dusk = (col: string, k = fade) => mix(col, '#2c2c6c', k);
  glow(c, x, y - h * 0.72, h * 1.05, halo, 0.34 * (1 - fade * 0.45), h * 0.9);
  c.save();
  c.translate(x, y);
  drawMushroom(c, w, h, [dusk(lit), dusk(mid), dusk(dark)], {
    stalk: [dusk('#c8cce6', fade + 0.12), dusk('#7a80ac', fade + 0.12)],
    outline: null,
    spots: 3,
    spotAlpha: 0.72 * (1 - fade * 0.7),
  });
  c.restore();
}

// ---- the trees ----

interface Trunk {
  x: number; // the middle of its foot
  foot: number;
  top: number;
  w: number;
  lean: number; // how far its top is to one side
}
// Where a trunk's bark is at height y: u goes from -1, its left edge, to 1, its right. Roots flare out at the
// foot, and it gets slowly thinner going up.
function bark({ x, foot, top, w, lean }: Trunk, u: number, y: number): Pt {
  const h = Math.max(0, foot - y),
    up = h / (foot - top);
  return [x + lean * up ** 1.3 + u * w * (0.5 - 0.14 * up + 0.55 * Math.exp(-h / 16)), y];
}
function trunkPath(c: Ctx, t: Trunk) {
  const ys: number[] = [];
  for (let y = t.foot; y > t.top; y -= t.foot - y < 60 ? 3 : 14) ys.push(y);
  ys.push(t.top);
  c.beginPath();
  for (const y of ys) c.lineTo(...bark(t, -1, y));
  for (const y of ys.reverse()) c.lineTo(...bark(t, 1, y));
  c.closePath();
}

// One layer of forest in one colour, which paints what's been drawn from top to bottom: the farther, the
// paler toward the light on the horizon. `ground` is how far down its ground starts at the strip's x. Returns
// its trunks.
function forest(
  c: Ctx,
  P: number,
  seed: number,
  o: {
    trees: number;
    width: readonly [number, number];
    leaves?: number; // how deep the mass of leaves overhead hangs, if it has one
    ground: (x: number) => number;
    stops: Stops;
    branches?: number;
    clearing?: readonly [number, number]; // from where to where no tree grows
  },
): Trunk[] {
  const rand = seeded(seed),
    { leaves = 0 } = o,
    trunks: Trunk[] = [];
  c.fillStyle = '#000';
  for (let i = 0; i < o.trees; i++) {
    const x = ((i + rand() * 0.8) / o.trees) * P,
      w = o.width[0] + rand() * (o.width[1] - o.width[0]),
      lean = (rand() - 0.5) * 34,
      foot = o.ground(x) + 10,
      tree: Trunk = { x, foot, top: -10, w, lean };
    if (o.clearing && x + w > o.clearing[0] && x - w < o.clearing[1]) continue;
    trunks.push(tree);
    repeat(P, (dx) => {
      trunkPath(c, { ...tree, x: x + dx });
      c.fill();
    });
    for (let b = 0; b < (o.branches ?? 0); b++) {
      const by = leaves + rand() * (foot - leaves) * 0.45,
        side = rand() < 0.5 ? -1 : 1,
        len = 46 + rand() * 90,
        rise = 24 + rand() * 50,
        [bx] = bark(tree, 0, by);
      // a branch thinning out to its tip, with a smaller one off it
      repeat(P, (dx) => {
        const at = (u: number, v: number): Pt => [bx + dx + side * len * u, by - rise * v];
        brush(c, at(0, -0.3), at(0.5, 0.1), at(1, 1), taper(w * 0.4, 1.6));
        c.fill();
        brush(c, at(0.46, 0.18), at(0.66, 0.2), at(0.94, 0.3), taper(w * 0.18, 1.2));
        c.fill();
      });
    }
  }
  // the mass of leaves overhead: big billows with smaller ones along them
  if (leaves)
    for (const [down, wide, deep] of [
      [0.28, [100, 190], [0.3, 0.72]],
      [0.34, [38, 80], [0.12, 0.42]],
    ] as const) {
      c.beginPath();
      c.moveTo(0, -4);
      lobes(c, 0, leaves * down, lobeRow(P, rand, wide, [leaves * deep[0], leaves * deep[1]]));
      c.lineTo(P, -4);
      c.closePath();
      c.fill();
    }
  // the rise of ground the trees stand on
  c.beginPath();
  c.moveTo(0, GROUND + 4);
  for (let x = 0; x <= P; x += 8) c.lineTo(x, o.ground(x));
  c.lineTo(P, GROUND + 4);
  c.closePath();
  c.fill();
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = linear(c, 0, 0, 0, GROUND, o.stops);
  c.fillRect(0, -4, P, GROUND + 8);
  c.globalCompositeOperation = 'source-over';
  return trunks;
}

// The farthest trees stand in front of the light on the horizon, and higher up they go off into the dark:
// leaves on them would be paler than the sky behind, and look like bubbles.
function drawFarTrees(c: Ctx) {
  forest(c, FOREST_P, 201, {
    trees: 34,
    width: [9, 20],
    ground: (x) => 392 - 14 * wave(x, FOREST_P, 3, 0.6) - 6 * wave(x, FOREST_P, 8),
    stops: [
      [0.06, 'rgba(84,76,152,0)'],
      [0.3, 'rgba(96,84,158,0.75)'],
      [0.46, '#6d5aa2'],
      [0.72, '#b67fa2'],
      [1, '#eda888'],
    ],
  });
  // the last of the day, low between the trunks
  const rand = seeded(202);
  for (let i = 0; i < 12; i++) {
    const x = rand() * FOREST_P,
      r = 110 + rand() * 120,
      y = 372 + rand() * 20;
    repeat(FOREST_P, (dx) => glow(c, x + dx, y, r, '#ffc98a', 0.3, 42), x, r);
  }
}

// Where the middle strip is bare: the stretch that is behind Mo's gate when it comes into view, so that he
// can be seen through it.
const CLEARING = [44, 196] as const;
function drawMidTrees(c: Ctx) {
  const ground = (x: number) => 408 - 12 * wave(x, FOREST_P, 4, 2) - 5 * wave(x, FOREST_P, 11, 1);
  forest(c, FOREST_P, 211, {
    trees: 19,
    width: [20, 38],
    leaves: 74,
    branches: 2,
    clearing: CLEARING,
    ground,
    stops: [
      [0, '#272a68'],
      [0.5, '#3e3c82'],
      [0.8, '#67508f'],
      [1, '#8a5f90'],
    ],
  });
  const rand = seeded(212);
  for (let i = 0; i < 11; i++) {
    const x = ((i + rand()) / 11) * FOREST_P,
      h = 34 + rand() * 40,
      kind = i;
    if (x + h > CLEARING[0] && x - h < CLEARING[1]) continue;
    repeat(FOREST_P, (dx) => glowShroom(c, x + dx, ground(x) + 8, h, kind, 0.62));
  }
}

const nearGround = (x: number) => 426 - 10 * wave(x, NEAR_P, 2, 1) - 4 * wave(x, NEAR_P, 5, 2.4);
// Where the near strip's big mushrooms stand: the strip and the light they give off at the end are drawn
// apart.
function nearMushrooms() {
  const rand = seeded(222);
  return Array.from({ length: 7 }, (_, i) => {
    const x = ((i + 0.2 + rand() * 0.6) / 7) * NEAR_P;
    return { x, y: nearGround(x) + 10, h: 58 + rand() * 62, kind: i + 1 };
  }).filter((m) => m.kind !== 6); // that one would stand right in front of Mo, as he looks out of his gate
}
function drawNearTrees(c: Ctx) {
  const soft = { colors: ['#58a892', '#3c807e', '#2f6370'], edge: null };
  const trunks = forest(c, NEAR_P, 221, {
    trees: 6,
    width: [34, 58],
    leaves: 52,
    branches: 2,
    ground: nearGround,
    stops: [
      [0, '#1b2056'],
      [0.6, '#2a3069'],
      [0.86, '#33436f'],
      [1, '#2d5a6c'],
    ],
  });
  // moss all along the rise, and creeping up the trunks that stand on it
  for (const [i, t] of trunks.entries()) {
    const w = t.w * 1.1,
      creeping = { ...soft, up: true, wide: [12, 22] } as const,
      thick = (u: number) => 46 - 26 * u;
    repeat(
      NEAR_P,
      (dx) =>
        inside(
          c,
          () => trunkPath(c, { ...t, x: t.x + dx }),
          () => moss(c, MOSS, t.x + dx - w, t.x + dx + w, () => t.foot, thick, 230 + i, creeping),
        ),
      t.x,
      w + 10,
    );
  }
  const rise = (x: number) => nearGround(x) + 1;
  moss(c, MOSS, 0, NEAR_P, rise, () => 11, 224, { ...soft, wide: [16, 34] });
  for (const { x, y, h, kind } of nearMushrooms())
    repeat(NEAR_P, (dx) => glowShroom(c, x + dx, y, h, kind, 0.46));
}

// The near strip's mushrooms alight, to be drawn as light: the wood's reward for cheering Mo up.
function drawHollowLights(c: Ctx) {
  for (const { x, y, h, kind } of nearMushrooms())
    repeat(NEAR_P, (dx) => {
      const color = kind % 2 ? '#fff0a0' : '#8feaff';
      glow(c, x + dx, y - h * 0.7, h * 1.15, color, 0.85, h * 0.85);
      glow(c, x + dx, y - h * 0.7, h * 0.5, '#fffbe0', 0.6, h * 0.36);
    });
}

// The mist the far mushrooms sit behind, so that Mo stands out from them. It is the same all the way across, so one
// narrow part stretches to fit: see-through at the top, thick near the ground.
function drawHollowMist(c: Ctx) {
  c.fillStyle = linear(c, 0, -170, 0, 0, [
    [0, rgba('#2a2a6c', 0)],
    [0.7, rgba('#2a2a6c', 0.3)],
    [1, rgba('#2a2a6c', 0.38)],
  ]);
  c.fillRect(0, -170, 64, 170);
}

// A great tree standing behind the fight; its foot at (0, 0), running off the top of the screen.
function drawTree(c: Ctx, kind: number) {
  const rand = seeded(230 + kind),
    w = 42 + kind * 8,
    tree: Trunk = { x: 0, foot: 6, top: -496, w, lean: (kind - 1) * 16 },
    shape = () => trunkPath(c, tree);
  shape();
  c.fillStyle = linear(c, -w * 0.6, 0, w * 0.6, 0, ['#525c99', '#383e80', '#20245c']);
  c.fill();
  inside(c, shape, () => {
    // a few long grooves in the bark, each thin at both ends, with the light catching one side of it
    for (let i = 0; i < 9; i++) {
      const u = -0.78 + (i % 5) * 0.36 + rand() * 0.14,
        y0 = -20 - (i % 3) * 150 - rand() * 60,
        y1 = y0 - 110 - rand() * 130,
        wide = 3 + rand() * 1.6;
      for (const [off, color, alpha, k] of [
        [1.8, '#7d88c4', 0.28, 0.6],
        [0, '#141440', 0.55, 1],
      ] as const) {
        const at = (y: number): Pt => [bark(tree, u, y)[0] + off, y];
        brush(c, at(y0), at((y0 + y1) / 2), at(y1), swell(wide * k));
        c.fillStyle = rgba(color, alpha);
        c.fill();
      }
    }
    // moss creeping up from the foot, higher on one side
    const side = kind % 2 ? 1 : -1;
    moss(
      c,
      MOSS,
      -w * 1.15,
      w * 1.15,
      () => 6,
      (u) => 38 + 34 * side * (u - 0.5),
      240 + kind,
      {
        up: true,
        wide: [13, 24],
        colors: ['#4ba58c', '#34807a', '#2a6470'],
        edge: null,
      },
    );
  });
  // shelf fungi growing out of the bark, one over the other, in the tree's own dim colours: nothing up here
  // is for standing on
  const side = kind === 1 ? -1 : 1,
    first = -150 - kind * 34;
  for (const [i, r] of [21, 17, 12].entries()) {
    const y = first - i * 24,
      [x] = bark(tree, side * 0.96, y);
    behind(c, () => {
      c.translate(x, y);
      c.scale(side, 1);
      // the light along its lip goes on top of it, and so comes first
      c.beginPath();
      c.moveTo(r * 0.2, -r * 0.27);
      c.bezierCurveTo(r * 0.7, -r * 0.34, r * 0.98, -r * 0.16, r, r * 0.08);
      line(c, '#a9b1e0', 1.5, 0.8);
      c.beginPath();
      c.moveTo(-8, -r * 0.3);
      c.bezierCurveTo(r * 0.5, -r * 0.5, r * 1.1, -r * 0.24, r * 1.1, r * 0.1);
      c.bezierCurveTo(r * 1.06, r * 0.4, r * 0.5, r * 0.5, -8, r * 0.9);
      c.closePath();
      c.fillStyle = linear(c, 0, -r * 0.4, 0, r * 0.7, ['#8089c2', '#6168a8', '#383d7c']);
      c.fill();
    });
  }
  melt(c, [0, 0], [0, 7]);
  behind(c, () => glow(c, 0, 4, w * 1.8, '#0b0a2a', 0.5, 12));
}

// ---- strips near the fight ----

// A fern from (x, y): a curved stem with leaflets getting smaller to the tip.
function fern(c: Ctx, x: number, y: number, len: number, lean: number, fill: string) {
  const steps = 8;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
  line(c, fill, 2);
  for (let i = 1; i <= steps; i++) {
    const u = i / steps,
      px = x + lean * u * u,
      py = y - len * u,
      l = (1 - u * 0.75) * len * 0.3;
    for (const side of [-1, 1]) {
      leaf(c, px, py, l, l * 0.26, -Math.PI / 2 + side * 1.15);
      c.fillStyle = fill;
      c.fill();
    }
  }
}

// The undergrowth behind the ground: ferns and low brush in the wood's dark blue-green.
function drawBrush(c: Ctx) {
  const rand = seeded(241);
  // the brush is two rows of billows, each one shape, with the last of the light along the top of it
  for (const [y, wide, deep, fill, lit] of [
    [GROUND - 14, [58, 96], [-16, -27], '#24585f', '#37757a'],
    [GROUND - 4, [40, 74], [-11, -21], '#1b4554', '#2a6068'],
  ] as const) {
    const row = lobeRow(BRUSH_P, rand, wide, deep),
      mass = (x: number, down: number) => {
        c.beginPath();
        c.moveTo(x, GROUND + 6);
        lobes(c, x, y + down, row);
        c.lineTo(x + BRUSH_P, GROUND + 6);
        c.closePath();
      };
    mass(0, 0);
    c.fillStyle = lit;
    c.fill();
    inside(
      c,
      () => mass(0, 0),
      () =>
        repeat(BRUSH_P, (dx) => {
          mass(dx + 1.5, 3);
          c.fillStyle = fill;
          c.fill();
        }),
    );
  }
  for (let i = 0; i < 44; i++) {
    const x = rand() * BRUSH_P,
      len = 32 + rand() * 34,
      lean = (rand() - 0.5) * 42,
      fill = mix('#2c7a72', '#3f9c84', rand());
    repeat(BRUSH_P, (dx) => fern(c, x + dx, GROUND + 2, len, lean, fill));
  }
  for (let i = 0; i < 26; i++) {
    const x = rand() * BRUSH_P,
      y = GROUND - 6 - rand() * 34,
      col = SHROOM_COLOURS[i % 3][3];
    repeat(BRUSH_P, (dx) => {
      glow(c, x + dx, y, 7, col, 0.7);
      circle(c, x + dx, y, 1.5);
      c.fillStyle = '#ffffff';
      c.fill();
    });
  }
}

// The leaves overhead, hanging in from the top of the screen in soft billows, with vines trailing down.
function drawCanopy(c: Ctx) {
  const rand = seeded(251);
  for (let i = 0; i < 14; i++) {
    const x = ((i + rand() * 0.8) / 14) * CANOPY_P,
      len = 44 + rand() * 62,
      sway = (rand() - 0.5) * 18;
    repeat(CANOPY_P, (dx) => {
      brush(c, [x + dx, 4], [x + dx + sway, len * 0.6], [x + dx + sway * 0.4, len], taper(2.8, 1));
      c.fillStyle = '#1a2a50';
      c.fill();
      for (let y = 26; y < len; y += 12) {
        leaf(c, x + dx + sway * (y / len), y, 9.5, 3.2, y % 24 ? 0.7 : Math.PI - 0.7);
        c.fillStyle = '#23405e';
        c.fill();
      }
    });
  }
  for (const [down, wide, deep, fill] of [
    [14, [84, 150], [24, 48], '#141c48'],
    [2, [60, 110], [18, 38], '#1b2a58'],
    [-8, [44, 84], [12, 30], '#27426a'],
  ] as const) {
    const row = lobeRow(CANOPY_P, rand, wide, deep);
    c.beginPath();
    c.moveTo(0, -4);
    lobes(c, 0, down, row);
    c.lineTo(CANOPY_P, -4);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    // a few leaves poking out along the edge say what it is made of
    let x = 0;
    for (const l of row) {
      const edge = lobe(l);
      for (const i of [8, 13, 17, 21, 26]) {
        const [dx, dy] = edge[i],
          len = 13 + rand() * 5,
          turn = Math.PI / 2 + (0.5 - dx / l[0]) * 1.8 + (rand() - 0.5) * 0.4, // fanning out
          px = x + dx - Math.cos(turn) * 5,
          py = down + dy - Math.sin(turn) * 5;
        repeat(CANOPY_P, (shift) => {
          leaf(c, px + shift, py, len, 4.6, turn, 0.5, 0.9);
          c.fill();
        });
      }
      x += l[0];
    }
  }
}

const FRONT_FERNS = ['#07121e', '#0d2030', '#123a48', '#1c4f5a'] as const;

// ---- the ground and what stands on it ----

// Glowing specks in the moss of the ground strip.
function drawSpecks(c: Ctx) {
  const rand = seeded(271);
  for (let i = 0; i < 46; i++) {
    const x = rand() * TILE,
      y = GROUND + 1 + rand() * 10,
      col = SHROOM_COLOURS[i % 3][3];
    repeat(TILE, (dx) => {
      glow(c, x + dx, y, 4.5, col, 0.65);
      circle(c, x + dx, y, 1);
      c.fillStyle = '#ffffff';
      c.fill();
    });
  }
}

// A trunk too tall to jump, cut off and mossy; (0, 0) is its bottom-left corner, and it is stretched to fit.
function drawStump(c: Ctx) {
  const left = () => {
      c.moveTo(1, -196);
      c.bezierCurveTo(2, -140, 5, -84, 4, -42);
      c.bezierCurveTo(3, -18, -4, -4, -12, 6);
    },
    right = () => {
      c.lineTo(82, 6);
      c.bezierCurveTo(74, -4, 67, -18, 66, -42);
      c.bezierCurveTo(65, -84, 68, -140, 69, -196);
    },
    body = () => {
      c.beginPath();
      left();
      right();
      c.closePath();
    };
  body();
  c.fillStyle = linear(c, 0, 0, 70, 0, ['#98768a', '#664a6c', '#3a2a4c']);
  c.fill();
  inside(c, body, () => {
    glow(c, 13, -104, 20, '#ffe2ee', 0.24, 96);
    // grooves in the bark: [x at the top, its y, x at the bottom, its y, how wide]
    for (const [xt, yt, xb, yb, wide] of [
      [13, -172, 14, -70, 3.4],
      [25, -150, 20, -22, 4],
      [39, -184, 41, -134, 3],
      [53, -168, 51, -44, 4.2],
      [33, -92, 37, -10, 3.4],
      [61, -120, 60, -58, 2.8],
      [8, -60, 3, -14, 2.8],
    ]) {
      for (const [off, color, alpha, k] of [
        [2, '#c9a6b6', 0.4, 0.55],
        [0, '#241633', 0.7, 1],
      ] as const) {
        brush(c, [xt + off, yt], [(xt + xb) / 2 + off + 2, (yt + yb) / 2], [xb + off, yb], swell(wide * k));
        c.fillStyle = rgba(color, alpha);
        c.fill();
      }
    }
    // a knot, where a branch once was
    ellipse(c, 43, -108, 8.5, 11, 0.12);
    c.fillStyle = '#8a6a80';
    c.fill();
    ellipse(c, 43.6, -107, 5.4, 7.6, 0.12);
    c.fillStyle = linear(c, 0, -116, 0, -99, ['#1f1230', '#3d2a4c']);
    c.fill();
    // the shade under its top
    c.fillStyle = linear(c, 0, -196, 0, -150, [rgba('#170d26', 0.5), rgba('#170d26', 0)]);
    c.fillRect(-4, -196, 78, 46);
  });
  c.beginPath();
  left();
  line(c, INK, 3);
  c.beginPath();
  right();
  line(c, INK, 3);
  // the cut top, with its rings, and the moss that has grown over its edge
  ellipse(c, 35, -196, 34, 8);
  c.fillStyle = radial(c, 35, -196, 34, ['#f0d9b4', '#c9a888', '#96745f'], 28, -198);
  c.fill();
  line(c, INK, 2.6);
  for (const k of [0.7, 0.42, 0.16]) {
    ellipse(c, 34, -196.5, 34 * k, 8 * k);
    line(c, '#8a6652', 1.3, 0.65);
  }
  moss(
    c,
    MOSS,
    -2,
    72,
    (x) => -196 + 8 * Math.sqrt(Math.max(0, 1 - ((x - 35) / 36) ** 2)),
    cushion(14),
    281,
    {
      wide: [12, 20],
    },
  );
  // the roots go down into more of it
  moss(
    c,
    MOSS,
    -13,
    83,
    () => 6,
    (u) => 13 + 9 * Math.abs(u - 0.5),
    282,
    { up: true, wide: [13, 22] },
  );
  melt(c, [0, 1], [0, 8]);
  behind(c, () => glow(c, 35, 4, 62, '#0b0a2a', 0.5, 7));
}

// A wall of brambles rising from the ground, (0, 0) at the middle of its foot: thick stems winding round each
// other, in the same dark red and cream thorns as any bramble, so it reads as a thing that won't let Pip by.
const WALL_H = 440;
function drawBrambleWall(c: Ctx) {
  // each stem: the middle of its way up, how far it winds to each side, how many times, where it starts, how
  // thick; the two at the back are darker
  for (const [mid, sway, turns, phase, thick, body, lit] of [
    [-15, 12, 2.2, 0.3, 9, '#5f1c36', '#8f3a54'],
    [15, 13, 1.8, 2.5, 9, '#5f1c36', '#8f3a54'],
    [-5, 17, 2.4, 3.7, 11, '#8a2b4c', '#d05f7c'],
    [7, 16, 1.9, 1, 10.5, '#8a2b4c', '#d05f7c'],
  ] as const) {
    const at = (y: number): Pt => [mid + sway * Math.sin((-y / WALL_H) * TAU * turns + phase), y],
      stem = () => {
        c.beginPath();
        for (let y = 8; y >= -WALL_H; y -= 5) c.lineTo(...at(y));
      };
    // a thorn every so often, on one side and then the other, pointing out and a little up
    for (let i = 0; i < 13; i++) {
      const y = -26 - i * 32 - mid * 0.4,
        side = i % 2 ? 1 : -1,
        [x] = at(y),
        tilt = Math.atan2(at(y - 4)[0] - at(y + 4)[0], 8), // how the stem leans there
        out = (side > 0 ? 0 : Math.PI) + tilt - side * 0.3,
        long = thick + 9;
      brush(
        c,
        [x, y],
        [x + Math.cos(out) * long * 0.6, y + Math.sin(out) * long * 0.6],
        [x + Math.cos(out - side * 0.2) * long, y + Math.sin(out - side * 0.2) * long],
        taper(thick * 0.85, 0.5),
      );
      c.fillStyle = '#fff1d6';
      c.fill();
      line(c, '#24070f', 1.6);
    }
    stem();
    line(c, '#24070f', thick + 4.4);
    stem();
    line(c, body, thick);
    c.save();
    c.translate(-thick * 0.24, 0);
    stem();
    line(c, lit, thick * 0.24, 0.85);
    c.restore();
    // a leaf here and there
    for (let i = 0; i < 4; i++) {
      const y = -58 - i * 96 - mid * 2,
        side = i % 2 ? -1 : 1;
      leaf(c, at(y)[0] + side * 3, y, 15, 5.4, side > 0 ? -0.5 : Math.PI + 0.5);
      c.fillStyle = i % 2 ? '#3f7a5a' : '#2f6450';
      c.fill();
      line(c, '#142e26', 1.6);
    }
  }
  moss(c, MOSS, -38, 38, () => 7, cushion(17), 292, { up: true, wide: [13, 20] });
  melt(c, [0, 2], [0, 8]);
  behind(c, () => {
    glow(c, 0, -WALL_H / 2, 40, '#12040c', 0.5, WALL_H * 0.6); // so that it is dark between the stems
    glow(c, 0, 2, 54, '#0b0a2a', 0.55, 10);
  });
}

// A flat-topped mushroom for Pip to stand on, w wide, its top at y = 0 (on its stalk, drawStem).
function drawShelf(c: Ctx, w: number) {
  const tip = w / 2 + 10,
    cap = () => {
      c.beginPath();
      c.moveTo(-tip, 4);
      c.bezierCurveTo(-tip, -6, -tip * 0.62, -8, 0, -8);
      c.bezierCurveTo(tip * 0.62, -8, tip, -6, tip, 4);
      c.bezierCurveTo(tip, 13, tip * 0.8, 13.5, tip * 0.56, 12);
      c.bezierCurveTo(tip * 0.3, 10.5, -tip * 0.3, 10.5, -tip * 0.56, 12);
      c.bezierCurveTo(-tip * 0.8, 13.5, -tip, 13, -tip, 4);
      c.closePath();
    },
    under = () => {
      c.beginPath();
      c.moveTo(-tip * 0.78, 9);
      c.bezierCurveTo(-tip * 0.5, 23, tip * 0.5, 23, tip * 0.78, 9);
    };
  // the gills underneath, fanning out from the stalk
  under();
  c.fillStyle = linear(c, 0, 8, 0, 20, ['#1a3c70', '#2f6da0']);
  c.fill();
  inside(c, under, () => {
    for (let i = -8; i <= 8; i++) {
      c.beginPath();
      c.moveTo(i * 2.4, 6);
      c.quadraticCurveTo((i / 8) * tip * 0.5, 12, (i / 8) * tip * 0.74, 22);
      line(c, '#7cc6de', 1.2, 0.4);
    }
  });
  under();
  line(c, INK, 2.6);
  cap();
  c.fillStyle = linear(c, 0, -8, 0, 13, ['#b9f8f0', '#5ecad4', '#2c7cac']);
  c.fill();
  inside(c, cap, () => {
    // spots of every size, the ones near the ends turning away
    for (const [u, y, rx, ry] of [
      [-0.86, 3, 6, 4],
      [-0.56, -2.6, 10, 3.2],
      [-0.28, 4.4, 5.5, 2.4],
      [0.04, -2.2, 12, 3.6],
      [0.38, 4, 7, 2.8],
      [0.62, -2.4, 8, 2.8],
      [0.9, 3.4, 5.5, 4],
    ] as const) {
      ellipse(c, u * tip + 0.6, y + 1.2, rx, ry);
      c.fillStyle = rgba('#1f5f90', 0.35);
      c.fill();
      ellipse(c, u * tip, y, rx, ry);
      c.fillStyle = '#eefffb';
      c.fill();
    }
    glow(c, -tip * 0.4, -6, tip * 0.7, '#ffffff', 0.5, 6);
  });
  cap();
  line(c, INK, 2.8);
}

// The tall stalk under a shelf: (0, 0) just under its top, `drop` long, with a frilly collar partway down and
// its foot in the moss.
function drawStem(c: Ctx, drop: number, lean: number) {
  const knee = drop - 24, // where it starts to spread
    down = (d: number) => {
      c.bezierCurveTo(d * 8 + lean * 2, drop * 0.3, d * 6.2, knee - 40, d * 11, knee);
      c.bezierCurveTo(d * 12.2, knee + 10, d * 15, drop - 4, d * 22, drop + 5);
    },
    body = () => {
      c.beginPath();
      c.moveTo(-8.5, 0);
      down(-1);
      c.lineTo(22, drop + 5);
      c.bezierCurveTo(15, drop - 4, 12.2, knee + 10, 11, knee);
      c.bezierCurveTo(6.2, knee - 40, 8 + lean * 2, drop * 0.3, 8.5, 0);
      c.closePath();
    };
  body();
  c.fillStyle = linear(c, -11, 0, 12, 0, ['#f3eff8', '#cac3dc', '#857ea9']);
  c.fill();
  inside(c, body, () => {
    for (const [x, y0, y1] of [
      [-2, 0.3, 0.62],
      [3, 0.5, 0.86],
      [-5, 0.66, 0.94],
    ]) {
      brush(
        c,
        [x + lean * 0.7, drop * y0],
        [x + lean * 0.7, drop * (y0 + y1) * 0.5],
        [x, drop * y1],
        swell(2),
      );
      c.fillStyle = rgba('#6f6896', 0.4);
      c.fill();
    }
    c.fillStyle = linear(c, 0, 0, 0, 34, [rgba('#2c2558', 0.6), rgba('#2c2558', 0)]);
    c.fillRect(-28, 0, 56, 34);
  });
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(d * 8.5, 0);
    down(d);
    line(c, INK, 2.6);
  }
  const skirt = () => {
    c.beginPath();
    c.moveTo(-9.5, -5);
    c.quadraticCurveTo(0, -2, 9.5, -5);
    c.bezierCurveTo(12, 0, 17.5, 3, 16.5, 7);
    c.bezierCurveTo(13.5, 5.5, 11, 10.5, 7.5, 8.8);
    c.bezierCurveTo(4.5, 7.4, 3, 12, 0, 10.2);
    c.bezierCurveTo(-3, 8.6, -4.5, 12.4, -7.5, 9);
    c.bezierCurveTo(-11, 7, -13.5, 10.5, -16.5, 7);
    c.bezierCurveTo(-17.5, 3, -12, 0, -9.5, -5);
    c.closePath();
  };
  c.save();
  c.translate(lean * 0.5, drop * 0.2);
  skirt();
  c.fillStyle = linear(c, -16, 0, 16, 0, ['#fffdff', '#ddd7ea', '#a8a1c8']);
  c.fill();
  for (const x of [-6, 0, 6]) {
    c.beginPath();
    c.moveTo(x * 0.8, -2);
    c.lineTo(x * 1.3, 6.5);
    line(c, '#8d86b2', 1.2, 0.7);
  }
  skirt();
  line(c, INK, 2.3);
  c.restore();
  moss(c, MOSS, -26, 26, () => drop + 6, cushion(17), 283, { up: true, wide: [10, 16] });
  melt(c, [0, drop + 1], [0, drop + 6]);
}

// The signpost at the start; (0, 0) is the foot of its post.
function drawWoodSign(c: Ctx) {
  roundRect(c, -4, -70, 8, 76, 3);
  c.fillStyle = linear(c, -4, 0, 4, 0, ['#8a6a78', '#4a3450']);
  c.fill();
  line(c, INK, 2.2);
  const board = () => {
    c.beginPath();
    c.moveTo(-62, -86);
    c.lineTo(50, -86);
    c.lineTo(66, -70);
    c.lineTo(50, -54);
    c.lineTo(-62, -54);
    c.quadraticCurveTo(-66, -70, -62, -86);
    c.closePath();
  };
  board();
  c.fillStyle = linear(c, 0, -86, 0, -54, ['#e6c9a4', '#c49c7e', '#9a7468']);
  c.fill();
  inside(c, board, () => {
    for (const y of [-78, -66, -58]) {
      c.beginPath();
      c.moveTo(-62, y);
      c.lineTo(66, y + 1);
      line(c, '#6a4a50', 1, 0.4);
    }
  });
  board();
  line(c, INK, 2.6);
  // moss along the top of it, hanging lower at one end
  moss(
    c,
    MOSS,
    -67,
    34,
    () => -87,
    (u) => cushion(9)(u) * (1 - u * 0.45),
    302,
    { wide: [9, 16] },
  );
  c.font = `700 14px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#3e2238';
  c.fillText(WOOD.sign, -4, -68);
  // it stands in the moss, with a glowing mushroom beside it
  moss(c, MOSS, -13, 15, () => 6, cushion(13), 303, { up: true, wide: [8, 13] });
  c.save();
  c.translate(-19, 2);
  glow(c, 0, -14, 22, SHROOM_COLOURS[0][3], 0.6);
  drawMushroom(c, 20, 20, SHROOM_COLOURS[0], { pen: 1.8, spots: 2 });
  c.restore();
  melt(c, [0, 1], [0, 6]);
  behind(c, () => glow(c, 0, 1, 34, '#0b0a2a', 0.45, 6));
}

// Mo's Hollow: an arch of two great roots meeting overhead, with glowing mushrooms, and his sign on top of
// it, so that nothing hangs in front of whoever is looking out of it; (0, 0) is the middle of its foot.
function drawWoodGate(c: Ctx) {
  // Where the arch is: u runs along it, from its left foot (-1) over the top (0) to its right foot (1), and t
  // across it, from its outer edge (0) to its inner one (1). It is half an ellipse on two legs, which spread
  // into the ground.
  const TURN = 0.62, // where the legs begin
    at = (u: number, t: number): Pt => {
      const side = u < 0 ? -1 : 1,
        s = Math.abs(u),
        wide = 76 - 23 * t;
      if (s < TURN) {
        const a = ((s / TURN) * Math.PI) / 2;
        return [side * wide * Math.sin(a), -64 - (124 - 26 * t) * Math.cos(a)];
      }
      const v = (s - TURN) / (1 - TURN);
      return [side * (wide + (26 - 36 * t) * v ** 3), -64 + 72 * v];
    },
    rim = (x: number) => -64 - 124 * Math.sqrt(Math.max(0, 1 - (x / 76) ** 2)); // its outer edge, over x
  const edge = (t: number) => {
      c.beginPath();
      for (let i = -50; i <= 50; i++) c.lineTo(...at(i / 50, t));
    },
    arch = () => {
      edge(0);
      for (let i = 50; i >= -50; i--) c.lineTo(...at(i / 50, 1));
      c.closePath();
    };
  arch();
  c.fillStyle = linear(c, -90, -120, 90, -40, ['#93718a', '#694c70', '#41304e']);
  c.fill();
  inside(c, arch, () => {
    // it turns away from the light along its inside and down its right leg
    edge(1);
    line(c, '#22122f', 12, 0.4);
    edge(0);
    line(c, linear(c, 20, 0, 90, 0, [rgba('#22122f', 0), '#22122f']), 14, 0.5);
    sweep(c, (v) => at(-0.94 + v * 1.1, 0.17), swell(5));
    c.fillStyle = rgba('#d3aebc', 0.6);
    c.fill();
    // the grain, twisting round it
    for (const [u0, u1, t] of [
      [-0.97, -0.64, 0.42],
      [-0.88, -0.7, 0.74],
      [-0.7, -0.38, 0.58],
      [-0.5, -0.14, 0.36],
      [-0.3, 0.06, 0.66],
      [0.02, 0.34, 0.4],
      [0.26, 0.58, 0.68],
      [0.44, 0.78, 0.34],
      [0.66, 0.96, 0.6],
      [0.84, 0.98, 0.28],
    ]) {
      sweep(c, (v) => at(u0 + (u1 - u0) * v, t), swell(3.2));
      c.fillStyle = rgba('#241434', 0.62);
      c.fill();
    }
  });
  for (const t of [0, 1]) {
    edge(t);
    line(c, INK, 3);
  }
  const shroom = (x: number, y: number, s: number, kind: number, lean = 0) => {
    glow(c, x, y - s * 0.7, s * 1.2, SHROOM_COLOURS[kind][3], 0.55);
    c.save();
    c.translate(x, y);
    c.rotate(lean);
    drawMushroom(c, s, s, SHROOM_COLOURS[kind], { pen: 2, spots: 3 });
    c.restore();
  };
  // moss over the top of it, and round its feet
  moss(c, MOSS, -66, 66, rim, cushion(18), 301, { wide: [13, 22] });
  for (const side of [-1, 1])
    moss(c, MOSS, side * 74 - 34, side * 74 + 34, () => 8, cushion(20), 304 + side, {
      up: true,
      wide: [14, 22],
    });
  // glowing mushrooms growing on it, two of them peeping over the sign
  shroom(-25, -176, 42, 1);
  shroom(22, -178, 46, 0);
  shroom(-61, rim(-61) + 7, 27, 0, -0.4);
  shroom(60, rim(60) + 7, 29, 2, 0.4);
  shroom(-108, 3, 22, 2);
  shroom(105, 3, 26, 0);
  // the sign
  const top = -203,
    board = () => roundRect(c, -51, top, 102, 27, 7);
  c.save();
  c.translate(1.5, 4);
  board();
  c.fillStyle = rgba(MOSS.shade, 0.4);
  c.fill();
  c.restore();
  board();
  c.fillStyle = linear(c, 0, top, 0, top + 27, ['#fff3c4', '#e8c98a']);
  c.fill();
  line(c, INK, 2.6);
  c.font = `700 13px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#4a2a50';
  c.fillText(WOOD.gate, 0, top + 14);
  melt(c, [0, 2], [0, 8]);
  behind(c, () => glow(c, 0, 2, 104, '#0b0a2a', 0.5, 9));
}

// Mo far away over the trees, still sulking: the same mushroom you will meet and his own blue, glowing, but
// with no outlines, and the dusk laid over him, thicker toward the ground. (0, 0) is his foot, which the
// trees hide.
const FAR_MO = { w: 270, h: 290, up: 262 }; // his part's size, and how much of it is over his foot
function drawFarMo(c: Ctx) {
  const k = 0.9, // a size down, and standing a little taller than he does close up, to read over the trees
    capH = 120,
    faceH = capH - 50,
    dusk = '#8a70a8';
  c.save();
  c.scale(k, k);
  stalkPath(c, capH - 10);
  c.fillStyle = linear(c, -60, 0, 60, 0, [MO_PALETTE.stalk.hi, MO_PALETTE.stalk.lit, MO_PALETTE.stalk.low]);
  c.fill();
  c.translate(0, -faceH);
  drawWholeFace(c, 'sulk', -0.6); // watching Pip come
  c.translate(0, faceH - capH);
  drawCap(c, MO_PALETTE.caps[0], false);
  c.restore();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = linear(c, 0, -170, 0, 0, [rgba(dusk, 0.3), rgba(dusk, 0.38), rgba(dusk, 0.8)]);
  c.fillRect(-FAR_MO.w / 2, -FAR_MO.up, FAR_MO.w, FAR_MO.h);
  c.globalCompositeOperation = 'source-over';
  behind(c, () => glow(c, 0, -120, 130, '#7feaff', 0.45, 110));
}

// The small mushroom that grows where a plant was cheered up, glowing and smiling; (0, 0) is where it stands.
function drawGlowBloom(c: Ctx, kind: number) {
  const col = SHROOM_COLOURS[kind],
    size = [34, 28, 31][kind];
  glow(c, 0, -size * 0.65, size * 1.15, col[3], 0.75);
  drawMushroom(c, size, size * 1.08, col, { pen: 2.2, spots: 3 });
  drawFace(c, 0, -size * 0.28, 0.26, 'happy');
}

// Small things strewn along the moss.
function drawDressing(c: Ctx, kind: number) {
  const rand = seeded(310 + kind);
  if (kind === 0 || kind === 1) {
    for (let i = 0; i < 3; i++)
      fern(c, (i - 1) * 4, 2, 20 + rand() * 12, (i - 1) * 9 + rand() * 4, i % 2 ? '#46b08a' : '#2f8f78');
  } else if (kind === 2 || kind === 3) {
    const col = SHROOM_COLOURS[kind - 2];
    glow(c, 0, -10, 15, col[3], 0.65);
    c.save();
    c.translate(-5, 0);
    drawMushroom(c, 11, 13, col, { pen: 1.4, spots: 2 });
    c.restore();
    c.save();
    c.translate(5, 0);
    drawMushroom(c, 15, 18, col, { pen: 1.5, spots: 2 });
    c.restore();
  } else if (kind === 4) {
    // a stone with a cap of moss, sunk in the ground
    const top = (x: number) => -5 - 8 * Math.sqrt(Math.max(0, 1 - (x / 12.5) ** 2));
    ellipse(c, 0, -5, 12, 8);
    c.fillStyle = radial(c, 0, -5, 13, [...MOSS.stone], -4, -9);
    c.fill();
    c.beginPath();
    c.ellipse(0, -5, 12, 8, 0, Math.PI * 0.82, Math.PI * 2.18);
    line(c, INK, 1.8);
    moss(c, MOSS, -11, 10, top, cushion(6.5), 314, { wide: [6, 9] });
    melt(c, [0, 0], [0, 3]);
  } else {
    for (let i = 0; i < 7; i++) {
      blade(c, (i - 3) * 3, 2, 9 + rand() * 9, 3.6, (i - 3) * 1.2);
      c.fillStyle = i % 2 ? '#58c49a' : '#2f8f78';
      c.fill();
    }
  }
}

export function bakeWood(scene: Scene) {
  bakeWoodEnemies(scene);
  bakeMo(scene);
  // the sky's own: the moon, with its glow on the same part so that the two cost one draw
  bake(
    scene,
    'moon',
    300,
    300,
    150,
    150,
    (c) => {
      c.fillStyle = radial(c, 0, 0, 150, [
        [0, 'rgba(226,236,255,0.72)'],
        [0.3, 'rgba(190,210,255,0.34)'],
        [1, 'rgba(160,180,255,0)'],
      ]);
      c.fillRect(-150, -150, 300, 300);
      // a soft round light with the faintest of shadows on it, mostly seen in pieces between the trunks
      const disc = () => circle(c, 0, 0, 40);
      disc();
      c.fillStyle = radial(c, 0, 0, 40, [
        [0, '#ffffff'],
        [0.72, '#eef0ff'],
        [0.92, 'rgba(206,216,250,0.94)'],
        [1, 'rgba(190,204,248,0.3)'],
      ]);
      c.fill();
      inside(c, disc, () => {
        for (const [x, y, r] of [
          [-12, -9, 15],
          [13, 9, 18],
          [-8, 20, 12],
        ])
          glow(c, x, y, r, '#a6b2e0', 0.5);
      });
    },
    1.6,
  );

  // the landscape, far to near
  bake(scene, 'wood-far', FOREST_P, GROUND + 4, 0, 0, drawFarTrees, SOFT);
  bake(scene, 'wood-far-mo', FAR_MO.w, FAR_MO.h, FAR_MO.w / 2, FAR_MO.up, drawFarMo, 1.5);
  bake(scene, 'hollow-mist', 64, 170, 0, 170, drawHollowMist, SOFT);
  bake(scene, 'hollow-lights', NEAR_P, GROUND + 4, 0, 0, drawHollowLights, HAZY);
  bake(scene, 'wood-mid', FOREST_P, GROUND + 4, 0, 0, drawMidTrees, SOFT);
  bake(scene, 'wood-near', NEAR_P, GROUND + 4, 0, 0, drawNearTrees, SOFT);
  for (let i = 0; i < WOOD_TREES; i++)
    bake(scene, `wood-tree-${i}`, 190, 500, 95, 490, (c) => drawTree(c, i), SOFT);
  for (let i = 0; i < WOOD_SHROOMS; i++) {
    const h = [190, 150, 120][i];
    bake(
      scene,
      `wood-shroom-${i}`,
      h * 2.3,
      h * 1.75,
      h * 1.15,
      h * 1.7,
      (c) => glowShroom(c, 0, 0, h, i, 0.34),
      SOFT,
    );
  }
  bake(scene, 'wood-brush', BRUSH_P, GROUND + 6 - 390, 0, -390, drawBrush);
  bake(scene, 'wood-canopy', CANOPY_P, 130, 0, 0, drawCanopy, SOFT);
  bake(
    scene,
    'wood-front',
    TILE,
    70,
    0,
    70,
    (c) =>
      drawFrontGrass(
        c,
        { x0: 0, x1: TILE, loops: true },
        seeded(261),
        FRONT_FERNS,
        (x) => Math.max(0, wave(x, TILE, 4)) * 16,
      ),
    SOFT,
  );

  // the ground; the pads, stalks and pits come in every size the stage and Mo's fight use
  const { platforms, ground } = STAGES[WOOD.stage],
    sizes = layoutSizes({ platforms: [...platforms, ...MO_PLATFORMS], ground });
  bakeStageGround(scene, 'wood', sizes.pits, MOSS, drawSpecks);
  bakeSoil(scene, 'wood', {
    fill: ['#8a6fa6', '#4f3a68'],
    specks: ['rgba(190,168,220,0.5)', 'rgba(26,14,44,0.45)'],
    pen: INK,
  });
  for (let i = 0; i < WOOD_DRESS; i++)
    bake(scene, `wood-dress-${i}`, 46, 46, 23, 40, (c) => drawDressing(c, i));

  // what stands on it
  bake(scene, 'wood-log', 80, 50, 4, 44, (c) => drawLog(c, 70, 30, DUSK_LOG, MOSS));
  bake(scene, 'wood-thorns', 92, 46, 10, 38, (c) => drawThorns(c, 72, MOSS.blades));
  bake(scene, 'wood-trunk', 96, 226, 13, 216, drawStump);
  // the bramble wall in two pieces, so that each is small enough to be as sharp as the rest of the fight
  bake(scene, 'wood-bramble-low', 112, 230, 56, 222, drawBrambleWall);
  bake(scene, 'wood-bramble-high', 112, 220, 56, 440, drawBrambleWall);
  bake(scene, 'wood-sign', 140, 104, 68, 98, drawWoodSign);
  bake(scene, 'wood-gate', 270, 280, 135, 272, drawWoodGate);
  for (let i = 0; i < WOOD_BLOOMS; i++)
    bake(scene, `wood-bloom-${i}`, 84, 84, 42, 78, (c) => drawGlowBloom(c, i));
  for (const w of sizes.pads)
    bake(scene, `wood-pad-${w}`, w + 44, 48, w / 2 + 20, 15, (c) => drawShelf(c, w));
  for (const drop of sizes.stalks)
    bake(scene, `wood-stalk-${drop}`, 56, drop + 8, 28, 2, (c) => drawStem(c, drop, drop % 2 ? 6 : -5));
  bake(scene, 'wood-pad-shadow', 180, 20, 90, 10, (c) => glow(c, 0, 0, 86, '#0b0a2a', 0.42, 8), SOFT);
}
