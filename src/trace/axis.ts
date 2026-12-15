/** Time-axis helpers for the ruler, gridlines and minimap. */

export interface View {
  start: number;
  end: number;
}

export interface Tick {
  t: number;
  major: boolean;
}

const SERIES = [1, 2, 5];

/** Major tick step (ms) so labels are at least `minPx` apart. */
export function majorStep(span: number, widthPx: number, minPx = 84): number {
  const target = (span * minPx) / Math.max(1, widthPx);
  let pow = 1;
  while (pow * 10 < target) pow *= 10;
  while (pow > target && pow > 1) pow /= 10;
  for (let p = pow; ; p *= 10) {
    for (const s of SERIES) if (s * p >= target) return s * p;
  }
}

export function ticks(view: View, widthPx: number): { step: number; ticks: Tick[] } {
  const span = view.end - view.start;
  const step = majorStep(span, widthPx);
  const minor = step / 5;
  const out: Tick[] = [];
  const first = Math.ceil(view.start / minor) * minor;
  for (let t = first; t <= view.end + 1e-6; t += minor) {
    const rounded = Math.round(t * 1000) / 1000;
    out.push({ t: rounded, major: Math.abs(rounded / step - Math.round(rounded / step)) < 1e-6 });
  }
  return { step, ticks: out };
}

export function formatTick(t: number, step: number): string {
  if (t === 0) return '0';
  if (step < 1000) return t < 1000 ? `${Math.round(t)}ms` : `${(t / 1000).toFixed(step % 100 === 0 ? 1 : 2)}s`;
  const decimals = step % 1000 === 0 ? 0 : 1;
  return `${(t / 1000).toFixed(decimals)}s`;
}

export const clampView = (v: View, duration: number, minSpan = 200): View => {
  let span = Math.min(duration, Math.max(minSpan, v.end - v.start));
  let start = Math.max(0, Math.min(v.start, duration - span));
  if (!Number.isFinite(start)) start = 0;
  span = Math.min(span, duration - start);
  return { start, end: start + span };
};

/** Zoom by `factor` (<1 zooms in) around the instant `anchor`. */
export function zoomView(v: View, factor: number, anchor: number, duration: number): View {
  const span = (v.end - v.start) * factor;
  const ratio = (anchor - v.start) / Math.max(1, v.end - v.start);
  const start = anchor - span * Math.min(1, Math.max(0, ratio));
  return clampView({ start, end: start + span }, duration);
}
