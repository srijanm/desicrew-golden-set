/*
 * The annotation tool: draws the task screen, takes the person's marks by touch,
 * then plays the reveal with everyone else's marks. Also draws finished tiles
 * for the golden set page.
 */
import { ANNOTATORS, seedMarks, type Box, type Pt, type Task } from '../data/tasks';

const NS = 'http://www.w3.org/2000/svg';
const W = 800;
const H = 1000;
const STAGGER = 320; // ms between each person's marks arriving

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector(sel) as T;

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const node = document.createElementNS(NS, tag);
  for (const k in attrs) node.setAttribute(k, String(attrs[k]));
  return node;
}

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function overlap(a: Box, b: Box) {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = ix * iy;
  return inter / (a.w * a.h + b.w * b.h - inter);
}

export type TaskResult = { taskId: string; points?: Pt[]; boxes?: Box[] };

/* ---------- drawing the person's own marks ---------- */
function drawMine(task: Task, mine: TaskResult, g: SVGGElement, labels: boolean) {
  g.replaceChildren();
  if (task.kind === 'boxes') {
    (mine.boxes ?? []).forEach((b, i) => {
      g.append(el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, class: 'my-box' }));
      if (labels) {
        const tag = el('text', { x: b.x + 6, y: b.y - 8, class: 'my-tag' });
        tag.textContent = `${task.className} ${i + 1}`;
        g.append(tag);
      }
    });
  } else {
    const pts = mine.points ?? [];
    const wrist = pts[5];
    if (wrist) pts.slice(0, 5).forEach((p) => g.append(el('line', { x1: wrist.x, y1: wrist.y, x2: p.x, y2: p.y, class: 'my-bone' })));
    pts.forEach((p, i) => {
      g.append(el('circle', { cx: p.x, cy: p.y, r: labels ? 17 : 12, class: 'my-point' }));
      if (labels) {
        const n = el('text', { x: p.x, y: p.y + 7, class: 'my-num' });
        n.textContent = String(i + 1);
        g.append(n);
      }
    });
  }
}

/* ---------- drawing everyone else's marks and the agreed answer ---------- */
function drawCrowd(task: Task, mine: TaskResult | null, gSeeds: SVGGElement, gConsensus: SVGGElement, animate: boolean) {
  const seeds = seedMarks(task);
  const delay = (node: SVGElement, ms: number) => {
    if (animate) node.style.setProperty('--d', `${ms}ms`);
    else node.classList.add('still');
  };
  const after = 500 + ANNOTATORS * STAGGER + 300;
  let count = 0;

  if (seeds.kind === 'boxes' && task.kind === 'boxes') {
    seeds.people.forEach((person, p) => {
      person.forEach(({ box }) => {
        const r = el('rect', { x: box.x, y: box.y, width: box.w, height: box.h, class: 'seed-box' });
        delay(r, 500 + p * STAGGER);
        gSeeds.append(r);
        count++;
      });
    });
    task.truth.forEach((t, i) => {
      const group = seeds.people.flatMap((person) => person.filter((m) => m.target === i).map((m) => m.box));
      const found = group.length;
      const myBox = mine?.boxes?.find((b) => overlap(b, t.box) > 0.3);
      if (myBox) group.push(myBox);
      if (group.length < 2) return;
      const c = {
        x: median(group.map((b) => b.x)),
        y: median(group.map((b) => b.y)),
        w: median(group.map((b) => b.w)),
        h: median(group.map((b) => b.h)),
      };
      const r = el('rect', { x: c.x, y: c.y, width: c.w, height: c.h, class: 'consensus-box' });
      delay(r, after + i * 160);
      gConsensus.append(r);
      const tag = el('text', { x: c.x + c.w, y: c.y + c.h + 26, class: 'consensus-tag' });
      tag.textContent = `${found + (myBox ? 1 : 0)}/${ANNOTATORS + (mine ? 1 : 0)}`;
      delay(tag, after + i * 160);
      gConsensus.append(tag);
    });
  } else if (seeds.kind === 'keypoints' && task.kind === 'keypoints') {
    seeds.people.forEach((person, p) => {
      person.forEach((pt) => {
        const c = el('circle', { cx: pt.x, cy: pt.y, r: 8, class: 'seed-point' });
        delay(c, 500 + p * STAGGER);
        gSeeds.append(c);
        count++;
      });
    });
    task.truth.forEach((_, i) => {
      const group = seeds.people.map((person) => person[i]);
      const myPt = mine?.points?.[i];
      if (myPt) group.push(myPt);
      const cx = group.reduce((s, p) => s + p.x, 0) / group.length;
      const cy = group.reduce((s, p) => s + p.y, 0) / group.length;
      const far = Math.max(...group.map((p) => Math.hypot(p.x - cx, p.y - cy)));
      const ring = el('circle', { cx, cy, r: Math.max(26, far + 12), class: 'consensus-ring' });
      delay(ring, after + i * 160);
      gConsensus.append(ring);
    });
  }
  return count;
}

/* ---------- a finished tile for the golden set page ---------- */
export function renderTile(task: Task, mine: TaskResult | null): SVGSVGElement {
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'tile-svg' });
  svg.append(el('image', { href: task.image, x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'xMidYMid slice', class: 'tile-img' }));
  const gSeeds = el('g', {});
  const gConsensus = el('g', {});
  const gMine = el('g', {});
  svg.append(gSeeds, gConsensus, gMine);
  drawCrowd(task, mine, gSeeds, gConsensus, false);
  if (mine) drawMine(task, mine, gMine, false);
  return svg;
}

/* ---------- one task, start to finish ---------- */
export function runTask(task: Task, index: number, total: number): Promise<TaskResult> {
  const svg = $<SVGSVGElement>('#stage-svg');
  const img = $<HTMLImageElement>('#stage-img');
  const stage = $('#stage');
  const screen = $('#tool');

  const gSeeds = el('g', {});
  const gConsensus = el('g', {});
  const gMine = el('g', {});
  const gDraft = el('g', {});
  svg.replaceChildren(gSeeds, gConsensus, gMine, gDraft);

  const result: TaskResult = task.kind === 'boxes' ? { taskId: task.id, boxes: [] } : { taskId: task.id, points: [] };
  const boxes = result.boxes ?? [];
  const points = result.points ?? [];
  let finished = false;

  screen.dataset.state = 'working';
  screen.dataset.kind = task.kind;
  $('#item-code').textContent = task.itemCode;
  $('#status-tag').textContent = 'unreviewed';
  $('#kicker').textContent = `Task ${index + 1} of ${total}`;
  $('#instruction').textContent = task.instruction;
  $('#helper').textContent = task.helper;
  $('#placeholder-flag').hidden = !task.imageIsPlaceholder;
  img.src = task.image;
  img.alt = task.kind === 'boxes' ? 'A street scene with several vehicles' : 'A hand seen from above';
  $('#tool-box').classList.toggle('on', task.kind === 'boxes');
  $('#tool-point').classList.toggle('on', task.kind === 'keypoints');
  $('#reveal').hidden = true;
  $('#work-controls').hidden = false;
  stage.classList.remove('dim');
  $('#tool-scroll').scrollTo({ top: 0 });

  const btnUndo = $<HTMLButtonElement>('#undo');
  const btnDone = $<HTMLButtonElement>('#done');
  const readout = $('#readout');
  const chip = $('#class-chip');
  const list = $('#mark-list');

  const toImage = (e: PointerEvent): Pt => {
    const r = svg.getBoundingClientRect();
    return {
      x: Math.min(W, Math.max(0, ((e.clientX - r.left) / r.width) * W)),
      y: Math.min(H, Math.max(0, ((e.clientY - r.top) / r.height) * H)),
    };
  };

  function refresh() {
    drawMine(task, result, gMine, true);
    list.replaceChildren();
    const names = task.kind === 'boxes' ? boxes.map((_, i) => `${task.className} ${i + 1}`) : points.map((_, i) => task.classes[i]);
    names.forEach((n) => {
      const li = document.createElement('li');
      li.textContent = n;
      list.append(li);
    });
    if (task.kind === 'boxes') {
      chip.textContent = task.className;
      btnDone.disabled = boxes.length === 0;
      btnUndo.disabled = boxes.length === 0;
      if (!boxes.length) readout.textContent = 'x –  y –  ·  – × –';
    } else {
      chip.textContent = task.classes[points.length] ?? 'complete';
      btnDone.disabled = points.length < task.classes.length;
      btnUndo.disabled = points.length === 0;
      const last = points[points.length - 1];
      readout.textContent = last
        ? `x ${Math.round(last.x)}  y ${Math.round(last.y)}  ·  ${points.length}/${task.classes.length}`
        : `x –  y –  ·  0/${task.classes.length}`;
    }
    list.scrollLeft = list.scrollWidth;
  }

  let start: Pt | null = null;
  let draft: SVGRectElement | null = null;
  const boxFrom = (a: Pt, b: Pt): Box => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) });

  function onDown(e: PointerEvent) {
    if (finished) return;
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    start = toImage(e);
    if (task.kind === 'boxes') {
      draft = el('rect', { x: start.x, y: start.y, width: 0, height: 0, class: 'my-box draft' });
      gDraft.append(draft);
    }
  }
  function onMove(e: PointerEvent) {
    if (finished || !start || !draft) return;
    e.preventDefault();
    const b = boxFrom(start, toImage(e));
    draft.setAttribute('x', String(b.x));
    draft.setAttribute('y', String(b.y));
    draft.setAttribute('width', String(b.w));
    draft.setAttribute('height', String(b.h));
    readout.textContent = `x ${Math.round(b.x)}  y ${Math.round(b.y)}  ·  ${Math.round(b.w)} × ${Math.round(b.h)}`;
  }
  function onUp(e: PointerEvent) {
    if (finished || !start) return;
    const p = toImage(e);
    if (task.kind === 'boxes') {
      const b = boxFrom(start, p);
      gDraft.replaceChildren();
      draft = null;
      if (b.w > 14 && b.h > 14) boxes.push(b);
    } else if (points.length < task.classes.length) {
      points.push(p);
    }
    start = null;
    refresh();
  }
  function onCancel() {
    start = null;
    draft = null;
    gDraft.replaceChildren();
  }

  svg.addEventListener('pointerdown', onDown);
  svg.addEventListener('pointermove', onMove);
  svg.addEventListener('pointerup', onUp);
  svg.addEventListener('pointercancel', onCancel);

  btnUndo.onclick = () => {
    if (task.kind === 'boxes') boxes.pop();
    else points.pop();
    refresh();
  };
  refresh();

  btnDone.onclick = () => {
    finished = true;
    screen.dataset.state = 'revealed';
    $('#status-tag').textContent = 'submitted';
    $('#work-controls').hidden = true;
    stage.classList.add('dim');
    const count = drawCrowd(task, result, gSeeds, gConsensus, true);
    const mineCount = task.kind === 'boxes' ? boxes.length : points.length;
    const unit = task.kind === 'boxes' ? 'boxes' : 'points';
    $('#reveal-stat').textContent = `${ANNOTATORS + 1} people · ${count + mineCount} ${unit} · agreement in blue`;
    $('#reveal-heading').textContent = task.revealHeading;
    $('#reveal-line').textContent = task.revealLine;
    $('#reveal-second').textContent = task.revealSecond;
    const trivia = $('#reveal-trivia');
    trivia.textContent = task.trivia ?? 'Trivia line to come from DesiCrew';
    trivia.classList.toggle('pending', task.trivia === null);
    $('#next').textContent = task.nextLabel;
    $('#reveal').hidden = false;
  };

  return new Promise((resolve) => {
    $<HTMLButtonElement>('#next').onclick = () => {
      svg.removeEventListener('pointerdown', onDown);
      svg.removeEventListener('pointermove', onMove);
      svg.removeEventListener('pointerup', onUp);
      svg.removeEventListener('pointercancel', onCancel);
      resolve(result);
    };
  });
}
