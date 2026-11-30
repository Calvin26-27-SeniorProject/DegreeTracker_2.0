// Motion for the standalone app (index.html): entrance animations, counters,
// card tilt, and the loading skeleton. Purely presentational: nothing here
// changes what's rendered, only how it appears. With "reduce motion" set in
// the OS, index.html's CSS turns the animations off and nothing here moves
// (the skeleton still shows, without its shimmer).

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// How long the skeleton shows at least, so a fast read doesn't just flash.
export const SKELETON_MIN_MS = 700;

// Cards that fade and rise in one after another when a page or tab appears.
const STAGGER = ['.results-bar', '.view-tabs', '.dash-card', '.summary', '.callout', '.req-section-title', '.req',
  '.programs-intro', '.program', '.transcript', '.intro-card', '.input-card', '.notice', '.steps-card'].join(', ');
// Only the first few get their own delay; the rest come in with the last one.
const STAGGER_CAP = 10;
const STAGGER_STEP_MS = 45;

let enterTimer = 0;

// Plays the entrance for whatever is visible now: staggered cards, donuts
// drawing in, meters filling, percentages counting up. Re-renders (planning a
// course, toggling a card) don't replay it: the CSS keys on body.is-entering,
// which is only set here.
export function playEntrance(root = document) {
  if (reduceMotion()) return;
  const body = document.body;
  let i = 0;
  for (const el of root.querySelectorAll(STAGGER)) {
    if (!el.offsetParent && el !== document.body) continue; // hidden (other page or tab)
    el.style.setProperty('--i', String(Math.min(i++, STAGGER_CAP)));
  }
  body.classList.remove('is-entering');
  void body.offsetWidth; // restart the animations
  body.classList.add('is-entering');
  countUp(root);
  clearTimeout(enterTimer);
  enterTimer = setTimeout(() => body.classList.remove('is-entering'), 1400 + STAGGER_CAP * STAGGER_STEP_MS);
}

// Donut percentages count up from 0 to their value ("62%"), then stay as rendered.
function countUp(root) {
  for (const el of root.querySelectorAll('.donut-value')) {
    const final = el.textContent;
    const m = /^(\d+)%$/.exec(final);
    if (!m || !el.closest('svg')?.getBoundingClientRect().width) continue;
    const target = Number(m[1]);
    const start = performance.now();
    const duration = 900;
    const tick = now => {
      if (!el.isConnected) return;
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = t < 1 ? `${Math.round(target * eased)}%` : final;
      if (t < 1) requestAnimationFrame(tick);
    };
    el.textContent = '0%';
    requestAnimationFrame(tick);
  }
}

// Cards lean slightly toward the pointer, with a soft highlight where it is.
// Mouse and pen only; touch screens and reduced motion get the static look.
const TILT = '.dash-card, .intro-card, .steps-card, .notice, .summary-chip';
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
    // Small chips tilt less than big cards.
    const max = el.matches('.summary-chip') ? MAX_TILT_DEG / 2 : MAX_TILT_DEG;
    el.classList.add('is-tilting');
    el.style.setProperty('--ry', `${((x - 0.5) * 2 * max).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - y) * 2 * max).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (current) reset(current); current = null; });
}

// A requirement card opening animates its details in; closing is immediate.
export function initCardMotion(root) {
  root.addEventListener('click', e => {
    const card = e.target.closest('.req-collapse')?.closest('.req');
    if (!card || card.classList.contains('is-collapsed') || reduceMotion()) return;
    card.classList.remove('is-expanding');
    void card.offsetWidth;
    card.classList.add('is-expanding');
    setTimeout(() => card.classList.remove('is-expanding'), 450);
  });
}

// The drop zone's file badge hops when a file lands on it.
export function bounceBadge() {
  const badge = document.querySelector('.file-badge');
  if (!badge || reduceMotion()) return;
  badge.classList.remove('is-dropped');
  void badge.offsetWidth;
  badge.classList.add('is-dropped');
  setTimeout(() => badge.classList.remove('is-dropped'), 700);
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
