// Motion for the standalone app (index.html): one effect, the Overview's "All
// requirements" card tilting toward the pointer, and the loading state while a
// file is read. Purely presentational. With "reduce motion" set in the OS, the
// card stays still.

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
