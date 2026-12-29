// Motion for the standalone app (index.html). Every movement answers something
// the student did: opened a page, folded a panel, jumped to a requirement,
// planned a course, changed a scenario. Purely presentational: the page is
// already in its final state when any of this runs, so nothing waits on it.
// Transform, opacity, clip-path, and color only; one easing curve (--ease in
// index.html). With "reduce motion" set in the OS, nothing here moves.

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const HIGHLIGHT = '#FBE9B5';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// How long the skeleton shows at least, so a fast read doesn't just flash.
export const SKELETON_MIN_MS = 700;

// The "All requirements" card leans slightly toward the pointer. Mouse and pen only;
// touch screens and reduced motion get the static look.
const TILT = '.dash-card.is-overall';
const MAX_TILT_DEG = 4;

export function initTilt() {
  if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
  let current = null;
  const reset = el => {
    el.classList.remove('is-tilting');
    el.style.removeProperty('--rx');
    el.style.removeProperty('--ry');
  };
  document.addEventListener('pointermove', e => {
    const el = reduceMotion() ? null : e.target.closest?.(TILT);
    if (current && current !== el) reset(current);
    current = el;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    el.classList.add('is-tilting');
    el.style.setProperty('--ry', `${((x - 0.5) * 2 * MAX_TILT_DEG).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - y) * 2 * MAX_TILT_DEG).toFixed(2)}deg`);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (current) reset(current); current = null; });
}

// Shows the results page's skeleton (body[data-loading]) while `work` runs,
// for at least SKELETON_MIN_MS. Returns work's result.
export async function withSkeleton(work) {
  document.body.dataset.loading = 'true';
  try {
    const [result] = await Promise.all([work(), new Promise(r => setTimeout(r, SKELETON_MIN_MS))]);
    return result;
  } finally {
    delete document.body.dataset.loading;
  }
}

// A page coming in: its first few parts rise into place, and for a new record
// ('record') the rings draw and the overall percentage counts up. index.html's
// CSS keys on body[data-enter], removed afterwards so re-renders don't replay it.
let enterTimer = null;
const endEnter = () => { enterTimer = setTimeout(() => { delete document.body.dataset.enter; }, 1400); };
// index.html starts with data-enter="page", so page 1 comes in on the first paint.
export const initEntrance = endEnter;
export function enterPage(kind = 'page') {
  clearTimeout(enterTimer);
  delete document.body.dataset.enter;
  if (reduceMotion()) return;
  void document.body.offsetWidth; // restart the animations
  document.body.dataset.enter = kind;
  endEnter();
  if (kind === 'record') rollNumbers(document.querySelector('.dash-card.is-overall .donut-value'), '0%', 900);
}

// The numbers in an element's text run from those in `from` to its own.
export function rollNumbers(el, from, duration = 500) {
  const to = el?.textContent;
  if (!el || !from || from === to || reduceMotion()) return;
  const start = (from.match(/\d+/g) || []).map(Number);
  const t0 = performance.now();
  const step = now => {
    const t = Math.min(1, Math.max(0, (now - t0) / duration));
    const eased = 1 - (1 - t) ** 3;
    let i = 0;
    el.textContent = t === 1 ? to : to.replace(/\d+/g, n => {
      const a = start[i++] ?? Number(n);
      return String(Math.round(a + (Number(n) - a) * eased));
    });
    if (t < 1) requestAnimationFrame(step);
  };
  step(t0);
}

// The selected tab's line slides over from the tab it was under.
export function slideTabLine(fromRect, tab) {
  if (!fromRect?.width || !tab || reduceMotion()) return;
  const to = tab.getBoundingClientRect();
  if (!to.width) return;
  tab.animate?.([{ transform: `translateX(${fromRect.left - to.left}px) scaleX(${fromRect.width / to.width})` }, { transform: 'none' }],
    { pseudoElement: '::after', duration: 320, easing: EASE });
}

// Marks where the student landed, or the row they just changed. `margin` is how
// far the color reaches past the element (0 for rows, which touch).
export function highlight(el, margin = 0) {
  if (!el || reduceMotion()) return;
  const on = { backgroundColor: HIGHLIGHT, boxShadow: `0 0 0 ${margin}px ${HIGHLIGHT}` };
  // No last keyframe: it fades to whatever color the element has itself.
  el.animate?.([on, { ...on, offset: 0.35 }],
    { duration: 1600, easing: 'ease-out' });
}

// Links to a requirement on this page light up its card on arrival. Runs after
// app.js has opened the tab and whatever the card is folded in.
export function initHighlights() {
  document.addEventListener('click', e => {
    const href = e.target.closest?.('a[href^="#"]')?.getAttribute('href');
    if (!href || href.length < 2) return;
    setTimeout(() => {
      const target = document.getElementById(href.slice(1));
      if (!target) return;
      // The highlight is the point here: don't fade the page in around it.
      delete document.body.dataset.enter;
      highlight(target, 8);
    });
  });
}

// Folding: the panel uncovers its contents while everything below it glides to
// its new place, instead of the page jumping. The panel is folded by its own
// handler (or the browser, for <details>); this only compares before and after.
const FOLDS = '.req, .overview-block, .summary-status-group';
const FOLD_MS = 280;
export function initFolds() {
  let running = false;
  document.addEventListener('click', e => {
    if (running || reduceMotion()) return;
    const summary = e.target.closest?.('details:not(.use-more) > summary');
    const header = e.target.closest?.('.req-collapse')
      || (!e.target.closest?.('button, a, input, select') && e.target.closest?.('.overview-block-header, .summary-status-header'));
    const panel = summary ? summary.parentElement : header && header.closest(FOLDS);
    if (!panel) return;
    running = true;
    const tab = document.body.dataset.tab;
    const height = panel.offsetHeight;
    const below = [];
    for (let el = panel; el && el !== document.body; el = el.parentElement) {
      for (let next = el.nextElementSibling; next; next = next.nextElementSibling) {
        if (next.getClientRects().length && !/fixed|sticky/.test(getComputedStyle(next).position)) {
          below.push([next, next.getBoundingClientRect().top]);
        }
      }
    }
    requestAnimationFrame(() => {
      running = false;
      if (!panel.isConnected || document.body.dataset.tab !== tab) return;
      const grew = panel.offsetHeight - height;
      if (!grew) return;
      const timing = { duration: grew > 0 ? FOLD_MS : FOLD_MS * 0.7, easing: EASE };
      // The clip leaves room for focus rings and chevrons past the edges.
      if (grew > 0) panel.animate?.([{ clipPath: `inset(-4px -12px ${grew}px -12px)` }, { clipPath: 'inset(-4px -12px -4px -12px)' }], timing);
      for (const [el, top] of below) {
        const now = el.getBoundingClientRect().top;
        const visible = Math.min(now, top) < window.innerHeight;
        if (visible && Math.abs(now - top) > 1) el.animate?.([{ transform: `translateY(${top - now}px)` }, { transform: 'none' }], timing);
      }
    });
  }, true);
}
