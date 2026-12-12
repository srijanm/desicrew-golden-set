/*
 * Task definitions for the mock.
 *
 * All coordinates are in image space: 800 wide by 1000 tall.
 * When a placeholder image is replaced by a real one, update `truth`
 * so the invented marks from "other people" sit on the right spots.
 *
 * MOCK ONLY: the marks returned by seedMarks() are invented.
 */

export type Pt = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

type Base = {
  id: string;
  itemCode: string;
  image: string;
  imageIsPlaceholder: boolean;
  instruction: string;
  helper: string;
  revealHeading: string;
  revealLine: string;
  revealSecond: string;
  trivia: string | null; // null = still to come from DesiCrew
  nextLabel: string;
};

export type KeypointTask = Base & {
  kind: 'keypoints';
  classes: string[];
  truth: Pt[]; // one per class
  spread: number[]; // how far other people's points scatter, per class
};

export type BoxTask = Base & {
  kind: 'boxes';
  className: string;
  truth: { box: Box; foundBy: number }[]; // foundBy = share of people who boxed it, 0..1
};

export type Task = KeypointTask | BoxTask;

export const ANNOTATORS = 9;

export const TASKS: Task[] = [
  {
    kind: 'keypoints',
    id: 'hand',
    itemCode: 'DC-GS-20 / ITEM 01',
    image: '/img/hand.jpg',
    imageIsPlaceholder: false,
    instruction: 'Mark the five fingertips, then the wrist.',
    helper: 'Tap each point. Undo removes your last one.',
    classes: ['thumb', 'index', 'middle', 'ring', 'little', 'wrist'],
    truth: [
      { x: 214, y: 494 },
      { x: 331, y: 336 },
      { x: 490, y: 246 },
      { x: 583, y: 292 },
      { x: 667, y: 408 },
      { x: 428, y: 786 },
    ],
    spread: [10, 10, 9, 10, 10, 40],
    revealHeading: 'Your points, with everyone else’s.',
    revealLine:
      'You just marked keypoints. A robot learns to use its hands from video of people’s hands at work, marked like this frame by frame.',
    revealSecond:
      'Look at the wrist. Nobody agrees exactly where a wrist starts. That is the kind of thing a golden set has to settle.',
    trivia: null,
    nextLabel: 'Next',
  },
  {
    kind: 'boxes',
    id: 'road',
    itemCode: 'DC-GS-20 / ITEM 02',
    image: '/img/road.jpg',
    imageIsPlaceholder: false,
    instruction: 'Draw a box around every vehicle.',
    helper: 'Drag from one corner to the other. Undo removes your last box.',
    className: 'vehicle',
    truth: [
      { box: { x: 143, y: 376, w: 158, h: 138 }, foundBy: 1 }, // bus
      { box: { x: 342, y: 426, w: 121, h: 150 }, foundBy: 1 }, // auto-rickshaw
      { box: { x: 505, y: 458, w: 180, h: 318 }, foundBy: 1 }, // near motorcycle
      { box: { x: 90, y: 442, w: 43, h: 98 }, foundBy: 0.9 }, // far motorcycle
      { box: { x: 296, y: 446, w: 30, h: 58 }, foundBy: 0.56 }, // car behind the bus
    ],
    revealHeading: 'Your boxes, with everyone else’s.',
    revealLine:
      'You just drew bounding boxes. A car that drives itself learns to see from millions of these.',
    revealSecond:
      'Look at the car behind the bus. Not everyone boxed it. That is the kind of thing a golden set has to settle.',
    trivia: null,
    nextLabel: 'See what you’ve made',
  },
];

/* Small seeded random generator, so the invented marks are the same on every visit. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Roughly bell-shaped value between -1 and 1. */
function wobble(r: () => number) {
  return (r() + r() + r()) / 1.5 - 1;
}

export type SeedMarks =
  | { kind: 'keypoints'; people: Pt[][] }
  | { kind: 'boxes'; people: { box: Box; target: number }[][] };

export function seedMarks(task: Task): SeedMarks {
  const r = rng(task.id === 'hand' ? 2007 : 2027);
  if (task.kind === 'keypoints') {
    const people: Pt[][] = [];
    for (let p = 0; p < ANNOTATORS; p++) {
      people.push(
        task.truth.map((t, i) => ({
          x: t.x + wobble(r) * task.spread[i],
          y: t.y + wobble(r) * task.spread[i] * (i === 5 ? 1.5 : 1),
        })),
      );
    }
    return { kind: 'keypoints', people };
  }
  const people: { box: Box; target: number }[][] = [];
  for (let p = 0; p < ANNOTATORS; p++) {
    const mine: { box: Box; target: number }[] = [];
    task.truth.forEach((t, i) => {
      // Spread "who found it" evenly so the count is stable: person p finds it if p/ANNOTATORS < foundBy.
      if (p / ANNOTATORS >= t.foundBy) return;
      const j = Math.min(9, Math.min(t.box.w, t.box.h) * 0.14);
      const x = t.box.x + wobble(r) * j;
      const y = t.box.y + wobble(r) * j;
      mine.push({
        target: i,
        box: { x, y, w: t.box.w + wobble(r) * j * 1.4, h: t.box.h + wobble(r) * j * 1.4 },
      });
    });
    people.push(mine);
  }
  return { kind: 'boxes', people };
}
