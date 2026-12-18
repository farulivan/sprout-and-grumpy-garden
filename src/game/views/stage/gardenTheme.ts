// The Garden Path as a StageWorldView draws it. Its parts are baked in ./art.ts; the trees, tufts and flowers
// are the arena's (../world/).
import { H } from '../../../config';
import { FAR_P } from '../world/land';
import { TILE } from '../world/turf';
import { BLOOMS, FENCE_P, HEDGES, MEADOW_P } from './art';
import type { StageTheme } from './StageWorldView';

export const GARDEN_THEME: StageTheme = {
  strips: [
    { key: 'stage-mountains', period: FAR_P, speed: 0.01, y: 0, depth: 0.1 },
    { key: 'stage-far', period: FAR_P, speed: 0.16, y: 0, depth: 0.3 },
    { key: 'stage-meadow', period: MEADOW_P, speed: 0.38, y: 0, depth: 0.4 },
  ],
  // Sunny peeks over the hills as Pip sets out, and by the time his gate is in view he towers over the meadow
  // beyond it
  horizon: { key: 'stage-far-sunny', x: [918, 852], y: 410, size: [0.44, 1.04] },
  // (it begins past the cottage's door)
  fence: { key: 'stage-fence', period: FENCE_P, speed: 0.85, y: 0, depth: 0.7, from: 156 },
  front: { key: 'stage-front-grass', period: TILE, speed: 1.12, y: H + 6 },
  home: { key: 'stage-cottage', x: 70, size: 0.82 }, // Pip's cottage
  // two trees, then a hedge; over the last stretch, sunflowers come up among them
  prop: (i, along) =>
    along > 0.66 && i % 3 !== 1
      ? { key: 'stage-sunflowers', size: 0.9 + ((i * 7) % 4) * 0.06 }
      : i % 3 === 1
        ? { key: `stage-hedge-${i % HEDGES}` }
        : { key: `tree-${(i * 2) % 3}`, size: 0.85 + ((i * 7) % 4) * 0.08 },
  ground: { tile: 'stage-ground', end: 'stage-ground-end', pit: (w) => `stage-pit-${w}` },
  dressing: (i) => (i % 3 === 0 ? `flower-${(i * 3) % 5}` : `tuft-${i % 3}`),
  log: 'stage-log',
  trunk: 'stage-log', // (the Garden Path has none)
  bramble: [], // (nor any glades)
  thorns: 'stage-thorns',
  pad: (w) => `stage-pad-${w}`,
  stalk: (drop) => `stage-stalk-${drop}`,
  padShadow: 'stage-pad-shadow',
  sign: 'stage-sign',
  gate: 'stage-gate',
  bloom: (i) => `stage-bloom-${i % BLOOMS}`,
  mood: () => 'calm', // a fine morning all the way along the path
};
