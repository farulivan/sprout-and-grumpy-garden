// A stage's world, back to front: the sky (it stays put), the landscape sliding past slower the farther away
// it is, the boss on the horizon growing as Pip nears him, what stands behind the fence (Pip's cottage,
// hedges, trees and sunflowers on the Garden Path), the fence, then the ground with its pits, logs, brambles
// and leaf pads, the sign and the gate, what grows where a grumpy plant was cheered up, and the blur in
// front. Which parts those are is the stage's theme (see gardenTheme.ts); this file lays them out for any
// stage's layout.
// Everything here is in world positions. Things that should seem to stay put, or to drift slower than the
// ground, are moved with the camera each frame by how far away they are.
import type { GameObjects, Scene } from 'phaser';
import { GROUND, W } from '../../../config';
import { clamp, lerp } from '../../../sim/math';
import type { Enemy } from '../../../sim/stage/enemies/enemy';
import type { Glade, Stage } from '../../../sim/stage/stage';
import { INV, part, unit } from '../../art/bake';
import { Air } from '../world/air';
import { Sky } from '../world/sky';
import { Weather, type Mood } from '../world/weather';
import { GROUND_BOTTOM, GROUND_TOP, ROOTS } from '../world/turf';
import { stalkDrop } from './art';

export interface StageDepths {
  back: number;
  ground: number;
  platforms: number;
  front: number;
}

// A strip of landscape that repeats: its part, how long it is before it repeats, how fast it slides against
// the ground (0 = stays put, 1 = moves with the ground) and how high it sits. depth: where it goes, just over
// depth.back (the boss on the horizon is at 0.2 and the props at 0.6).
export interface StripTheme {
  readonly key: string;
  readonly period: number;
  readonly speed: number;
  readonly y: number;
  readonly depth: number;
  readonly tint?: 'hill' | 'land'; // which of the weather's tints it takes, if not the land's
}
// The boss, far off over the land: where on the screen he stands and how big he is, as the stage begins and
// as its gate comes into view. He moves with the camera, like the rest of the landscape: a little faster than
// the strip behind him and slower than the one in front, which always hides his foot (y). Placed by Pip's own
// steps instead, he would follow Pip around as if stuck to the screen.
export interface HorizonTheme {
  readonly key: string;
  readonly x: readonly [number, number];
  readonly y: number;
  readonly size: readonly [number, number];
}
// A prop that stands behind the fence. size: how big, if it is scaled at all.
export interface PropTheme {
  readonly key: string;
  readonly size?: number;
}
// What a stage's world is made of: the keys of its baked parts, and the weather along it.
export interface StageTheme {
  readonly strips: readonly StripTheme[]; // far to near
  readonly horizon: HorizonTheme;
  // the nearest strip, sliding just slower than the ground; from: where it begins, if not at the start
  readonly fence: StripTheme & { readonly from?: number };
  readonly front: Omit<StripTheme, 'depth'>; // the blur in front of it all, sliding just faster
  readonly home?: PropTheme & { readonly x: number }; // what stands at the start, before the row of props
  readonly prop: (i: number, along: number) => PropTheme; // the i-th in the row; along: how far along (0 to 1)
  // the strip that tiles along the ground, the end of a stretch of it, and a pit of this width
  readonly ground: { readonly tile: string; readonly end: string; readonly pit: (w: number) => string };
  readonly dressing: (i: number) => string; // the i-th small thing strewn along the ground
  readonly log: string; // baked 70 wide and 30 high, and stretched to fit
  readonly trunk: string; // baked 70 wide and 200 high, and stretched to fit
  readonly bramble: readonly string[]; // the pieces of a glade's wall, each with (0, 0) at its foot's middle
  readonly thorns: string; // baked 72 wide, and stretched to fit
  readonly pad: (w: number) => string; // a leaf pad of this width
  readonly stalk: (drop: number) => string; // what holds up a pad, this far above the ground
  readonly padShadow: string;
  readonly sign: string;
  readonly gate: string;
  readonly bloom: (i: number) => string; // the i-th thing to grow where a plant was cheered up
  readonly mood: (progress: number) => Mood; // the weather, by how far along the stage Pip is (0 to 1)
  readonly moodSpeed?: number; // how quickly it turns, if not at the usual pace
  readonly moon?: boolean; // a night sky: a moon and no sun
}

const MARGIN = 80; // how far past the edges of the view things are still shown
const PROP_SPEED = 0.72; // how fast the props behind the fence slide, against the ground
export const PROP_Y = GROUND - 8; // where their feet are: just behind the turf
// The sun hangs farther in than it does over the arena, clear of the golden seeds under the hearts.
const SUN = { x: 262, y: 112 };

// A strip of landscape that repeats, sliding at `speed` times the camera's pace (0 = stays put, 1 = moves
// with the ground). One with a `from` begins there instead of going on forever to the left.
class Strip {
  readonly copies: GameObjects.Image[];

  constructor(
    scene: Scene,
    key: string,
    private period: number,
    private speed: number,
    y: number,
    depth: number,
    private from = -Infinity,
  ) {
    const n = Math.ceil((W + MARGIN) / period) + 1;
    this.copies = Array.from({ length: n }, () => part(scene, key, 0, y).setDepth(depth));
  }

  sync(camX: number) {
    const gone = camX * this.speed, // how far the strip has slid
      start = this.from === -Infinity ? 0 : this.from,
      first = Math.floor((gone - start) / this.period); // the copy at the left edge of the view
    this.copies.forEach((img, i) => {
      const at = start + (first + i) * this.period;
      img.setX(camX + at - gone).setVisible(at >= this.from);
    });
  }
}

// Images set along the stage at fixed world positions, shown only while near the view. w: how far each
// reaches to the right of its x.
class Strewn {
  constructor(readonly items: { x: number; w?: number; image: GameObjects.Image }[]) {}
  sync(camX: number) {
    for (const { x, w = 0, image } of this.items)
      image.setVisible(x + w > camX - MARGIN && x < camX + W + MARGIN);
  }
}

interface Prop {
  x: number; // where it stands in its layer
  image: GameObjects.Image;
}

export class StageWorldView {
  private weather = new Weather();
  private skyLayer: GameObjects.Container;
  private airLayer: GameObjects.Container;
  private sky: Sky;
  private air: Air;
  private strips: Strip[];
  private horizon: GameObjects.Image; // the boss, far off
  private props: Prop[] = []; // what stands behind the fence, sliding at PROP_SPEED
  private fence: Strip;
  private front: Strip;
  private ground: { x0: number; x1: number; tiles: GameObjects.TileSprite }[] = [];
  private caps: Strewn;
  private dressing: Strewn; // tufts and flowers along the ground
  private pads: { image: GameObjects.Image; y: number; x: number }[] = [];
  private walls: { glade: Glade; images: GameObjects.Image[] }[] = [];
  private fixed: GameObjects.Image[] = []; // logs, trunks, thorns, stalks and the sign
  private blooms: GameObjects.Image[] = [];
  private bloomsUsed = 0;
  private known = new Set<Enemy>();
  private depth: StageDepths;
  private scene: Scene;
  private t = 0;
  private blink = 1;
  // What takes the weather's tints, and the tints they have now. (On a stage whose weather never turns, nothing.)
  private hillParts: GameObjects.Image[] = [];
  private landParts: GameObjects.Image[] = [];
  private groundParts: (GameObjects.Image | GameObjects.TileSprite)[] = [];
  private tints = { hill: 0xffffff, land: 0xffffff, ground: 0xffffff };

  constructor(
    scene: Scene,
    stage: Stage,
    depth: StageDepths,
    private theme: StageTheme,
  ) {
    this.scene = scene;
    this.depth = depth;
    this.skyLayer = scene.add.container(0, 0).setDepth(depth.back);
    this.sky = new Sky(scene, this.skyLayer, SUN);
    if (theme.moon) this.sky.nightSky(scene);
    this.weather.snap(theme.mood(0));
    const strip = (s: Omit<StripTheme, 'depth'>, at: number, from?: number) =>
      new Strip(scene, s.key, s.period, s.speed, s.y, at, from);
    this.strips = theme.strips.map((s) => strip(s, depth.back + s.depth));
    this.horizon = part(scene, theme.horizon.key).setDepth(depth.back + 0.2);
    this.airLayer = scene.add.container(0, 0).setDepth(depth.back + 0.5);
    this.air = new Air(scene, this.airLayer, depth);
    this.fence = strip(theme.fence, depth.back + theme.fence.depth, theme.fence.from);
    this.front = strip(theme.front, depth.front);
    this.caps = new Strewn([]);
    this.dressing = new Strewn([]);
    this.build(stage);
    this.air.settle(this.weather);
    this.gatherTinted();
  }

  // Everything that depends on the stage's layout.
  private build(stage: Stage) {
    const scene = this.scene,
      depth = this.depth,
      theme = this.theme;
    // a row of props behind the fence, the home first
    const layerEnd = W + (stage.length - W) * PROP_SPEED;
    const prop = ({ key, size }: PropTheme) => {
      const image = part(scene, key).setDepth(depth.back + 0.6);
      return size === undefined ? image : image.setScale(unit(key) * size);
    };
    if (theme.home) this.props.push({ x: theme.home.x, image: prop(theme.home) });
    for (let x = 300, i = 0; x < layerEnd + 200; x += 210 + ((i * 97) % 120), i++)
      this.props.push({ x, image: prop(theme.prop(i, x / layerEnd)) });
    for (const p of this.props) p.image.setY(PROP_Y);

    // the ground: one tiling strip per stretch, kept to the part in view; the ends of each stretch, and pits
    const { tile, end, pit } = theme.ground;
    const solids = stage.solids.filter((s) => s.y === GROUND);
    const caps: { x: number; w?: number; image: GameObjects.Image }[] = [];
    for (const s of solids) {
      const tiles = scene.add
        .tileSprite(s.x, GROUND_TOP, 1, GROUND_BOTTOM - GROUND_TOP, tile)
        .setOrigin(0, 0)
        .setTileScale(unit(tile))
        .setDepth(depth.ground);
      this.ground.push({ x0: s.x, x1: s.x + s.w, tiles });
    }
    const u = unit(end);
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (i > 0) {
        caps.push({
          x: s.x,
          image: part(scene, end, s.x, 0)
            .setScale(-u, u)
            .setDepth(depth.ground + 0.02),
        });
        const gap0 = solids[i - 1].x + solids[i - 1].w,
          w = s.x - gap0;
        caps.push({ x: gap0, w, image: part(scene, pit(w), gap0, 0).setDepth(depth.ground - 0.01) });
      }
      if (i < solids.length - 1)
        caps.push({
          x: s.x + s.w,
          image: part(scene, end, s.x + s.w, 0).setDepth(depth.ground + 0.02),
        });
    }
    this.caps = new Strewn(caps);

    // small things strewn along the ground, never at a pit's edge
    const dressing: { x: number; image: GameObjects.Image }[] = [];
    for (const s of solids)
      for (let x = s.x + 30, i = 0; x < s.x + s.w - 30; x += 26 + ((i * 53) % 23), i++) {
        const key = theme.dressing(i),
          image = part(scene, key, x, ROOTS).setDepth(depth.ground + 0.01);
        image.setScale(unit(key) * (0.7 + ((i * 11) % 6) * 0.07));
        dressing.push({ x, image });
      }
    this.dressing = new Strewn(dressing);

    // logs, brambles, leaf pads, the sign and the gate
    for (const s of stage.solids.filter((r) => r.y !== GROUND && !stage.trunks.includes(r)))
      this.fixed.push(
        part(scene, theme.log, s.x, s.y + s.h)
          .setScale((unit(theme.log) * s.w) / 70, (unit(theme.log) * s.h) / 30)
          .setDepth(depth.ground + 0.03),
      );
    for (const s of stage.trunks)
      this.fixed.push(
        part(scene, theme.trunk, s.x, s.y + s.h)
          .setScale((unit(theme.trunk) * s.w) / 70, (unit(theme.trunk) * s.h) / 200)
          .setDepth(depth.ground + 0.03),
      );
    for (const t of stage.thorns)
      part(scene, theme.thorns, t.x, t.y + t.h)
        .setScale((unit(theme.thorns) * t.w) / 72, unit(theme.thorns))
        .setDepth(depth.ground + 0.03);
    for (const p of stage.platforms) {
      const mid = p.x + p.w / 2,
        overPit = !solids.some((s) => mid > s.x && mid < s.x + s.w),
        stalk = theme.stalk(stalkDrop(p, overPit));
      if (!overPit) part(scene, theme.padShadow, mid, GROUND + 4).setDepth(depth.ground + 0.04);
      this.fixed.push(part(scene, stalk, mid, p.y + 8).setDepth(depth.platforms));
      const image = part(scene, theme.pad(p.w)).setDepth(depth.platforms);
      this.pads.push({ image, x: mid, y: p.y });
    }
    this.fixed.push(part(scene, theme.sign, stage.startX + 130, GROUND - 1).setDepth(depth.ground + 0.03));
    part(scene, theme.gate, stage.gateX, GROUND).setDepth(depth.ground + 0.03);
  }

  // Sort what's been made by which of the weather's tints it takes.
  private gatherTinted() {
    this.theme.strips.forEach((s, i) =>
      (s.tint === 'hill' ? this.hillParts : this.landParts).push(...this.strips[i].copies),
    );
    this.landParts.push(...this.fence.copies, ...this.props.map((p) => p.image));
    this.groundParts.push(
      ...this.front.copies,
      ...this.ground.map((g) => g.tiles),
      ...this.caps.items.map((i) => i.image),
      ...this.dressing.items.map((i) => i.image),
      ...this.fixed,
      ...this.pads.map((p) => p.image),
    );
  }

  private retint() {
    const { hillTint, landTint, groundTint } = this.weather.look;
    if (hillTint !== this.tints.hill) {
      this.tints.hill = hillTint;
      for (const image of this.hillParts) image.setTint(hillTint);
    }
    if (landTint !== this.tints.land) {
      this.tints.land = landTint;
      for (const image of this.landParts) image.setTint(landTint);
    }
    if (groundTint !== this.tints.ground) {
      this.tints.ground = groundTint;
      for (const image of this.groundParts) image.setTint(groundTint);
    }
  }

  // A new run of the same stage: the flowers from the last one go, its glades stand open again, and the
  // weather is back to how the stage begins.
  reset(stage: Stage) {
    this.weather.snap(this.theme.mood(0));
    this.air.settle(this.weather);
    for (const b of this.blooms) b.setVisible(false);
    this.bloomsUsed = 0;
    this.known.clear();
    this.walls = stage.glades.map((glade, i) => ({
      glade,
      images: (this.walls[i]?.images ?? this.makeWalls()).map((image, n) =>
        image.setX(n < this.theme.bramble.length ? glade.x0 : glade.x1).setVisible(false),
      ),
    }));
  }

  // Both of a glade's walls: the left one's pieces, then the right one's.
  private makeWalls() {
    const { bramble } = this.theme;
    return [...bramble, ...bramble].map((key) =>
      part(this.scene, key, 0, GROUND + 4).setDepth(this.depth.platforms),
    );
  }

  // A glade's brambles spring up as it shuts, and wither as it opens.
  private syncWalls() {
    for (const { glade, images } of this.walls) {
      const up =
        glade.state === 'closed'
          ? Math.min(1, glade.t / 0.22)
          : glade.state === 'open'
            ? Math.max(0, 1 - glade.t / 0.45)
            : 0;
      for (const image of images) image.setVisible(up > 0).setScale(INV, INV * up);
    }
  }

  sync(stage: Stage, camX: number, dt: number) {
    const t = (this.t += dt);
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 2.5 + Math.random() * 3;
    this.weather.update(this.theme.mood(stage.progress), dt, this.theme.moodSpeed);
    this.retint();
    const near = clamp(camX / (stage.length - W), 0, 1), // how far along the stage the view is
      pan = (near - 0.5) * 0.6;

    this.skyLayer.setX(camX);
    this.sky.sync(t, dt, this.weather, pan, 'happy', this.blink < 0);
    for (const s of this.strips) s.sync(camX);
    // the boss, far off over the land, comes closer as the stage goes by
    const { key, x: across, y, size } = this.theme.horizon;
    this.horizon
      .setPosition(camX + lerp(across[0], across[1], near), y)
      .setScale(unit(key) * lerp(size[0], size[1], near))
      .setRotation(Math.sin(t * 0.7) * 0.025);
    for (const p of this.props) {
      const x = p.x + camX * (1 - PROP_SPEED);
      p.image.setX(x).setVisible(x > camX - 200 && x < camX + W + 200);
    }
    this.fence.sync(camX);

    for (const g of this.ground) {
      const x0 = Math.max(g.x0, camX - MARGIN),
        x1 = Math.min(g.x1, camX + W + MARGIN);
      g.tiles.setVisible(x1 > x0);
      if (x1 > x0) {
        g.tiles.setX(x0).setSize(x1 - x0, GROUND_BOTTOM - GROUND_TOP);
        g.tiles.tilePositionX = x0 / unit('stage-ground');
      }
    }
    this.caps.sync(camX);
    this.dressing.sync(camX);
    for (const pad of this.pads) {
      const bob = Math.sin(t * 1.5 + pad.x) * 2;
      pad.image.setPosition(pad.x, pad.y + bob).setRotation(Math.sin(t * 1.1 + pad.x) * 0.012);
    }
    this.growBlooms(stage, t);
    this.syncWalls();
    this.front.sync(camX);

    this.airLayer.setX(camX);
    this.air.sync(t, dt, this.weather, pan, stage.state === 'down', camX);
  }

  // Where a grumpy plant on the ground was cheered up, something happy grows and stays (a smiling flower, on
  // the Garden Path).
  private growBlooms(stage: Stage, t: number) {
    const now = new Set(stage.enemies);
    for (const e of now) this.known.add(e);
    for (const e of this.known) {
      if (now.has(e)) continue;
      this.known.delete(e);
      const rootY = e.bloomY();
      if (!e.dead || rootY === null) continue;
      let bloom = this.blooms[this.bloomsUsed];
      if (!bloom) {
        bloom = part(this.scene, this.theme.bloom(this.bloomsUsed)).setDepth(this.depth.ground + 0.04);
        this.blooms.push(bloom);
      }
      bloom.setPosition(e.x, rootY).setVisible(true).setData('born', t);
      this.bloomsUsed++;
    }
    for (let i = 0; i < this.bloomsUsed; i++) {
      const b = this.blooms[i],
        age = t - (b.getData('born') as number),
        grow = Math.min(1, age / 0.35),
        overshoot = 1 + Math.sin(grow * Math.PI) * 0.35;
      b.setScale(INV * grow * overshoot).setRotation(Math.sin(t * 1.4 + b.x * 0.05) * 0.06);
    }
  }
}
