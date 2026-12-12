/*
 * The journey: prologue, why, two tasks, payoff, name, twentieth-year page.
 * MOCK: nothing is saved or sent. Results live in memory for this visit only.
 */
import QRCode from 'qrcode';
import { TASKS } from '../data/tasks';
import { SET_ITEMS } from '../data/set';
import { renderTile, runTask, type TaskResult } from './annotator';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;

function show(id: string) {
  document.querySelectorAll<HTMLElement>('.screen').forEach((s) => {
    const on = s.id === id;
    s.classList.toggle('on', on);
    if (on) s.scrollTop = 0;
  });
  document.querySelectorAll('.scroll-cue').forEach((c) => c.classList.remove('on'));
}

/* ---------- scroll cue: a nudge on screens that go on below the fold ----------
 * It fades once the person scrolls themselves (swipe, wheel or keys). Programmatic scrolls,
 * such as snapping or landing on the set, leave it alone. */
function scrollCue(screenId: string) {
  const screen = $('#' + screenId);
  const cue = $('#cue-' + screenId);
  const hide = () => cue.classList.remove('on');
  screen.addEventListener('touchmove', hide, { passive: true });
  screen.addEventListener('wheel', hide, { passive: true });
  screen.addEventListener('keydown', hide);
  return () => cue.classList.add('on');
}

/* ---------- prologue: the box opens as the person scrolls ---------- */
function prologue() {
  const screen = $('#prologue');
  const track = $('.pro-track');
  const closed = $('#pro-closed');
  const open = $('#pro-open');
  const capClosed = $('#cap-closed');
  const capOpen = $('#cap-open');
  const hint = $('#scroll-hint');
  const ramp = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));

  const update = () => {
    const span = track.offsetHeight - screen.clientHeight;
    const p = Math.min(1, Math.max(0, screen.scrollTop / span));
    const lift = ramp(p, 0.12, 0.6);
    closed.style.opacity = String(1 - lift);
    closed.style.transform = `scale(${1 + lift * 0.12}) translateY(${-lift * 6}%)`;
    open.style.opacity = String(lift);
    open.style.transform = `scale(${0.94 + lift * 0.06})`;
    capClosed.style.opacity = String(1 - ramp(p, 0.05, 0.3));
    capOpen.style.opacity = String(ramp(p, 0.5, 0.75));
    hint.style.opacity = String(1 - ramp(p, 0, 0.08));
  };
  screen.addEventListener('scroll', update, { passive: true });
  update();
}

/* ---------- payoff: each beat arrives as it scrolls into view ---------- */
function payoff() {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('in')),
    { root: $('#payoff'), threshold: 0.35 },
  );
  document.querySelectorAll('#payoff .beat').forEach((b) => io.observe(b));
}

/* ---------- the twentieth-year page ---------- */
function buildYearPage(results: TaskResult[], name: string | null) {
  $('#banner').textContent = name ? `Thank you, ${name}. You’re on the golden set.` : 'Thank you. You’re on the golden set.';
  const tiles = $('#tiles');
  tiles.replaceChildren();
  SET_ITEMS.forEach((item) => {
    const tile = document.createElement('article');
    tile.className = 'tile';
    const task = TASKS[item.n - 1];
    const mine = task ? results.find((r) => r.taskId === task.id) ?? null : null;
    const art = document.createElement('div');
    art.className = 'tile-art';
    if (task) {
      art.append(renderTile(task, mine));
    } else {
      art.classList.add('empty', `tool-${item.tool}`);
      art.innerHTML = '<span>asset to come</span>';
    }
    const code = document.createElement('div');
    code.className = 'tile-code';
    code.textContent = `ITEM ${String(item.n).padStart(2, '0')}`;
    const title = document.createElement('div');
    title.className = 'tile-title';
    title.textContent = item.title;
    const by = document.createElement('div');
    by.className = 'tile-by';
    if (mine) {
      tile.classList.add('yours');
      by.textContent = name ? `Verified by ${name} and 9 at DesiCrew` : 'Verified by you and 9 at DesiCrew';
    } else {
      by.textContent = 'Verified by 9 at DesiCrew';
    }
    tile.append(art, code, title, by);
    tiles.append(tile);
  });
}

/* ---------- the whole flow ---------- */
export function boot() {
  let results: TaskResult[] = [];
  prologue();
  payoff();
  const cuePayoff = scrollCue('payoff');
  const cueYear = scrollCue('year');

  const startTasks = async () => {
    results = [];
    show('tool');
    for (let i = 0; i < TASKS.length; i++) results.push(await runTask(TASKS[i], i, TASKS.length));
    document.querySelectorAll('#payoff .beat').forEach((b) => b.classList.remove('in'));
    show('payoff');
    cuePayoff();
  };

  const finish = (name: string | null) => {
    buildYearPage(results, name);
    show('year');
    // Land on the golden set, as the real page will.
    requestAnimationFrame(() => {
      const screen = $('#year');
      screen.scrollTop = $('#set').offsetTop - 12;
      cueYear();
    });
  };

  $('#begin').addEventListener('click', () => show('why'));
  $('#start-tasks').addEventListener('click', startTasks);
  $('#to-name').addEventListener('click', () => {
    show('name');
  });
  $('#name-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $<HTMLInputElement>('#name-input').value.trim();
    finish(name || null);
  });
  $('#anonymous').addEventListener('click', () => finish(null));
  $('#again').addEventListener('click', () => {
    $<HTMLInputElement>('#name-input').value = '';
    show('prologue');
  });

  // A recipient holding the real kit skips the prologue.
  if (new URLSearchParams(location.search).get('from') === 'kit') show('why');

  // On a laptop, offer a QR code so people can open it on their own phone.
  QRCode.toString(location.href, { type: 'svg', margin: 0, color: { dark: '#eaf0fa', light: '#0000' } })
    .then((svg) => ($('#qr').innerHTML = svg))
    .catch(() => {});
}
