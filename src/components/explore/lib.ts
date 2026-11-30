// Shared helpers for the "Explore the data" section on /research.
// Every number shown comes from src/data/research.json. Nothing here rounds
// or recomputes a published value: formatting only (0.27 -> "27%"), sorting,
// and the group sums the section asks for (labelled as sums where shown).
import data from '../../data/research.json';

export { data };

export const DOI = 'https://doi.org/10.1016/j.ijdrr.2026.106362';
export const CORRIGENDUM = 'https://doi.org/10.1016/j.ijdrr.2026.106432';
export const cite = (where: string) => `${where}, Dittrich et al. 2026`;

/** One bar. `kind` picks fill + pattern; `tag` is a visible text label so
 *  groups never rely on colour alone; `sep` draws a rule above the row. */
export type Bar = {
  label: string;
  pct: number;
  kind?: string;
  tag?: string;
  group?: string;
  sep?: boolean;
};

/** Largest to smallest. Array.prototype.sort is stable, so ties keep the
 *  paper's order. */
export const sortDesc = <T extends { pct: number }>(xs: readonly T[]): T[] => [...xs].sort((a, b) => b.pct - a.pct);

/** Slices the published figure doesn't label go last, after a rule. */
export const isUnlabeled = (label: string) => /not labeled in figure/i.test(label);

export const withUnlabeledLast = (xs: readonly Bar[]): Bar[] => {
  const labeled = sortDesc(xs.filter((x) => !isUnlabeled(x.label)));
  const rest = xs.filter((x) => isUnlabeled(x.label)).map((x) => ({ ...x, kind: 'unlabeled', sep: true }));
  return [...labeled, ...rest];
};

/** A fraction from the file as a percent string, at the file's precision. */
export const fmtRate = (v: number) => `${Number((v * 100).toFixed(1))}%`;

export const stars = (p: number) => (p < 0.01 ? '***' : p < 0.05 ? '**' : p < 0.1 ? '*' : '');
export const starsText = (p: number) =>
  p < 0.01 ? 'significant at p < 0.01' : p < 0.05 ? 'significant at p < 0.05' : p < 0.1 ? 'significant at p < 0.1' : '';

export const sum = (xs: readonly { pct: number }[]) => xs.reduce((n, x) => n + x.pct, 0);

/** "Label 31%; Label 25%" for aria-label summaries. */
export const listValues = (xs: readonly { label: string; pct: number }[]) =>
  xs.map((x) => `${x.label} ${x.pct}%`).join('; ');
