/*
 * The annotation tool: draws the task screen, takes the person's marks by touch,
 * then plays the reveal with everyone else's marks.
 */
import { ANNOTATORS, seedMarks, type Box, type Pt, type Task } from '../data/tasks';

const NS = 'http://www.w3.org/2000/svg';
const W = 800;
const H = 1000;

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

export function runTask(task: Task, index: number, total: number): Promise<TaskResult> {
  const svg = $<SVGSVGElement>('#stage-svg');
  const img = $<HTMLImageElement>('#stage-img');
  const stage = $('#stage');
  const screen = $('#tool');

  const gSeeds = el('g', { class: 'layer-seeds' });
  const gConsensus = el('g', { class: 'layer-consensus' });
  const gMine = el('g', { class: 'layer-mine' });
  const gDraft = el('g', { class: 'layer-draft' });
  svg.replaceChildren(gSeeds, gConsensus, gMine, gDraft);

  const points: Pt[] = [];
  const boxes: Box[] = [];
  let finished = false;

  // ---------- static text ----------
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

  // ---------- drawing the person's marks ----------
  function refresh() {
    gMine.replaceChildren();
    list.replaceChildren();
    if (task.kind === 'boxes') {
      boxes.forEach((b, i) => {
        gMine.append(el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, class: 'my-box' }));
        const tag = el('text', { x: b.x + 6, y: b.y - 8, class: 'my-tag' });
        tag.textContent = `${task.className} ${i + 1}`;
        gMine.append(tag);
        const li = document.createElement('li');
        li.textContent = `${task.className} ${i + 1}`;
        list.append(li);
      });
      chip.textContent = task.className;
      btnDone.disabled = boxes.length === 0;
      btnUndo.disabled = boxes.length === 0;
      if (!boxes.length) readout.textContent = 'x –  y –  ·  – × –';
    } else {
      const wrist = points[5];
      if (wrist) {
        points.slice(0, 5).forEach((p) => {
          gMine.append(el('line', { x1: wrist.x, y1: wrist.y, x2: p.x, y2: p.y, class: 'my-bone' }));
        });
      }
      points.forEach((p, i) => {
        gMine.append(el('circle', { cx: p.x, cy: p.y, r: 17, class: 'my-point' }));
        const n = el('text', { x: p.x, y: p.y + 7, class: 'my-num' });
        n.textContent = String(i + 1);
        gMine.append(n);
        const li = document.createElement('li');
        li.textContent = task.classes[i];
        list.append(li);
      });
      const next = task.classes[points.length];
      chip.textContent = next ?? 'complete';
      btnDone.disabled = points.length < task.classes.length;
      btnUndo.disabled = points.length === 0;
      const last = points[points.length - 1];
      readout.textContent = last
        ? `x ${Math.round(last.x)}  y ${Math.round(last.y)}  ·  ${points.length}/${task.classes.length}`
        : `x –  y –  ·  0/${task.classes.length}`;
    }
    list.scrollLeft = list.scrollWidth;
  }

  // ---------- touch handling ----------
  let start: Pt | null = null;
  let draft: SVGRectElement | null = null;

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
    if (finished || !start || task.kind !== 'boxes' || !draft) return;
    e.preventDefault();
    const p = toImage(e);
    const b = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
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
      const b = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
      gDraft.replaceChildren();
      draft = null;
      if (b.w > 28 && b.h > 28) boxes.push(b);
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

  // ---------- the reveal ----------
  function reveal() {
    finished = true;
    screen.dataset.state = 'revealed';
    $('#status-tag').textContent = 'submitted';
    $('#work-controls').hidden = true;
    stage.classList.add('dim');
    const seeds = seedMarks(task);
    let count = 0;

    if (seeds.kind === 'boxes' && task.kind === 'boxes') {
      seeds.people.forEach((person, p) => {
        person.forEach(({ box }) => {
          const r = el('rect', { x: box.x, y: box.y, width: box.w, height: box.h, class: 'seed-box' });
          r.style.setProperty('--d', `${400 + p * 230}ms`);
          gSeeds.append(r);
          count++;
        });
      });
      const after = 400 + ANNOTATORS * 230 + 300;
      task.truth.forEach((t, i) => {
        const group = seeds.people.flatMap((person) => person.filter((m) => m.target === i).map((m) => m.box));
        const mine = boxes.find((b) => overlap(b, t.box) > 0.3);
        if (mine) group.push(mine);
        if (group.length < 2) return;
        const c = {
          x: median(group.map((b) => b.x)),
          y: median(group.map((b) => b.y)),
          w: median(group.map((b) => b.w)),
          h: median(group.map((b) => b.h)),
        };
        const r = el('rect', { x: c.x, y: c.y, width: c.w, height: c.h, class: 'consensus-box' });
        r.style.setProperty('--d', `${after + i * 140}ms`);
        gConsensus.append(r);
        const found = seeds.people.filter((person) => person.some((m) => m.target === i)).length;
        const tag = el('text', { x: c.x + c.w, y: c.y + c.h + 26, class: 'consensus-tag' });
        tag.textContent = `${found + (mine ? 1 : 0)}/${ANNOTATORS + 1}`;
        tag.style.setProperty('--d', `${after + i * 140}ms`);
        gConsensus.append(tag);
      });
      $('#reveal-stat').textContent = `${ANNOTATORS + 1} people · ${count + boxes.length} boxes · agreement shown in blue`;
    } else if (seeds.kind === 'keypoints' && task.kind === 'keypoints') {
      seeds.people.forEach((person, p) => {
        person.forEach((pt) => {
          const c = el('circle', { cx: pt.x, cy: pt.y, r: 7, class: 'seed-point' });
          c.style.setProperty('--d', `${400 + p * 230}ms`);
          gSeeds.append(c);
          count++;
        });
      });
      const after = 400 + ANNOTATORS * 230 + 300;
      task.truth.forEach((_, i) => {
        const group = seeds.people.map((person) => person[i]);
        if (points[i]) group.push(points[i]);
        const cx = group.reduce((s, p) => s + p.x, 0) / group.length;
        const cy = group.reduce((s, p) => s + p.y, 0) / group.length;
        const far = Math.max(...group.map((p) => Math.hypot(p.x - cx, p.y - cy)));
        const ring = el('circle', { cx, cy, r: Math.max(24, far + 10), class: 'consensus-ring' });
        ring.style.setProperty('--d', `${after + i * 140}ms`);
        gConsensus.append(ring);
      });
      $('#reveal-stat').textContent = `${ANNOTATORS + 1} people · ${count + points.length} points · agreement shown in blue`;
    }

    $('#reveal-heading').textContent = task.revealHeading;
    $('#reveal-line').textContent = task.revealLine;
    $('#reveal-second').textContent = task.revealSecond;
    const trivia = $('#reveal-trivia');
    trivia.textContent = task.trivia ?? 'Trivia line to come from DesiCrew';
    trivia.classList.toggle('pending', task.trivia === null);
    $('#next').textContent = task.nextLabel;
    $('#reveal').hidden = false;
    requestAnimationFrame(() => $('#tool-scroll').scrollTo({ top: 0, behavior: 'smooth' }));
  }

  btnDone.onclick = reveal;

  return new Promise((resolve) => {
    $<HTMLButtonElement>('#next').onclick = () => {
      svg.removeEventListener('pointerdown', onDown);
      svg.removeEventListener('pointermove', onMove);
      svg.removeEventListener('pointerup', onUp);
      svg.removeEventListener('pointercancel', onCancel);
      stage.classList.remove('dim');
      resolve(task.kind === 'boxes' ? { taskId: task.id, boxes } : { taskId: task.id, points });
    };
  });
}
