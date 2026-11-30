import { useEffect, useId, useMemo, useState } from 'react';
import { PLACEHOLDER, gapTakeaways, takeaways } from '../../data/survey-takeaways';
import SurveyChart, { type Row, type Series, type SeriesCell } from './SurveyChart';
import type { Cell, Group, Question, SurveyIndex } from './types';
import { ZONES } from './types';
import './survey-explorer.css';

// Validated with the dataviz skill's validator against white:
// one series = brand teal; actual vs preferred = brand teal + ember (all six
// checks pass); HOLC zones are graded B -> D, so they take an ordinal teal ramp.
const SINGLE: Series = { key: 'overall', name: 'All providers', color: '#1FA2B5' };
const ZONE_SERIES: Series[] = [
  { key: 'B', name: 'Zone B', color: '#5BB8C6' },
  { key: 'C', name: 'Zone C', color: '#1A8495' },
  { key: 'D', name: 'Zone D', color: '#0E5A66' },
];
const ACTUAL_COLOR = '#1FA2B5';
const PREFERRED_COLOR = '#EC6A42';

// The grade names the 1930s Home Owners' Loan Corporation gave each zone.
const ZONE_GRADE: Record<string, string> = { B: 'Still desirable', C: 'Declining', D: 'Hazardous' };

type View = 'all' | 'zone';

function useMedia(query: string): boolean {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    setMatch(mq.matches);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

function toCell(cell: Cell | undefined, n: number): SeriesCell {
  if (!cell) return { pct: null, count: null, n, state: 'not-asked' };
  if (cell.suppressed) return { pct: null, count: null, n, state: 'suppressed' };
  return { pct: cell.pct, count: cell.count, n, state: 'shown' };
}

function cellText(c: SeriesCell): string {
  if (c.state === 'suppressed') return 'n<5, suppressed';
  if (c.state === 'not-asked') return 'Not asked';
  return `${c.pct}%`;
}

function buildRows(q: Question, view: View, partner: Question | null): { rows: Row[]; series: Series[] } {
  if (partner) {
    const actual = q.pair?.role === 'actual' ? q : partner;
    const preferred = actual === q ? partner : q;
    const keys = [...actual.categories.map((c) => c.key)];
    for (const c of preferred.categories) if (!keys.includes(c.key)) keys.push(c.key);
    const series: Series[] = [
      { key: 'actual', name: 'What they do now', color: ACTUAL_COLOR },
      { key: 'preferred', name: 'What they’d prefer', color: PREFERRED_COLOR },
    ];
    const rows = keys.map((key) => {
      const a = actual.categories.find((c) => c.key === key);
      const p = preferred.categories.find((c) => c.key === key);
      const ac = toCell(a?.values.overall, actual.n.overall);
      const pc = toCell(p?.values.overall, preferred.n.overall);
      return {
        label: (a ?? p)!.label,
        actual: ac.pct ?? 0,
        actual__cell: ac,
        preferred: pc.pct ?? 0,
        preferred__cell: pc,
      } as Row;
    });
    return { rows, series };
  }

  const series = view === 'zone' ? ZONE_SERIES : [SINGLE];
  const rows = q.categories.map((c) => {
    const row: Row = { label: c.label } as Row;
    for (const s of series) {
      const cell = toCell(c.values[s.key as Group], q.n[s.key as Group]);
      row[s.key] = cell.pct ?? 0;
      row[`${s.key}__cell`] = cell;
    }
    return row;
  });
  return { rows, series };
}

function readUrl(): { q?: string; view?: View; compare?: boolean } {
  if (typeof window === 'undefined') return {};
  const p = new URLSearchParams(window.location.search);
  return {
    q: p.get('q') ?? undefined,
    view: p.get('view') === 'zone' ? 'zone' : undefined,
    compare: p.get('compare') === '1',
  };
}

export default function SurveyExplorer() {
  const [index, setIndex] = useState<SurveyIndex | null>(null);
  const [themes, setThemes] = useState<Record<string, Question[]>>({});
  const [selected, setSelected] = useState<string>('alerts-smoke-type');
  const [view, setView] = useState<View>('all');
  const [compare, setCompare] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const narrow = useMedia('(max-width: 639px)');
  const reduceMotion = useMedia('(prefers-reduced-motion: reduce)');
  const uid = useId();
  const tableId = `${uid}-table`;

  useEffect(() => {
    const fromUrl = readUrl();
    if (fromUrl.q) setSelected(fromUrl.q);
    if (fromUrl.view) setView(fromUrl.view);
    if (fromUrl.compare) setCompare(true);
    fetch('/data/survey/index.json')
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then(setIndex)
      .catch(() => setError('The survey data didn’t load. Refresh the page to try again.'));
  }, []);

  const themeOf = useMemo(() => {
    const map: Record<string, string> = {};
    index?.themes.forEach((t) => t.questions.forEach((q) => (map[q.id] = t.id)));
    return map;
  }, [index]);

  // Fetch the theme file holding the selected question (pairs share a theme).
  useEffect(() => {
    if (!index) return;
    const themeId = themeOf[selected];
    if (!themeId) {
      setSelected(index.themes[0].questions[0].id);
      return;
    }
    if (themes[themeId]) return;
    const file = index.themes.find((t) => t.id === themeId)!.file;
    fetch(file)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d) => setThemes((prev) => ({ ...prev, [themeId]: d.questions })))
      .catch(() => setError('This question’s data didn’t load. Refresh the page to try again.'));
  }, [index, selected, themeOf, themes]);

  const question = themes[themeOf[selected]]?.find((q) => q.id === selected) ?? null;
  const partner = question?.pair ? (themes[themeOf[question.pair.id]]?.find((q) => q.id === question.pair!.id) ?? null) : null;
  const comparing = compare && !!question?.pair && !!partner;

  // Keep the last good question on screen while the next theme file loads.
  const [shown, setShown] = useState<Question | null>(null);
  useEffect(() => {
    if (question) setShown(question);
  }, [question]);
  const q = question ?? shown;
  const loading = !question && !!shown;

  useEffect(() => {
    if (!index) return;
    const p = new URLSearchParams(window.location.search);
    p.set('q', selected);
    if (view === 'zone') p.set('view', 'zone');
    else p.delete('view');
    if (compare) p.set('compare', '1');
    else p.delete('compare');
    window.history.replaceState(null, '', `${window.location.pathname}?${p.toString()}`);
  }, [index, selected, view, compare]);

  const { rows, series } = useMemo(
    () => (q ? buildRows(q, comparing ? 'all' : view, comparing ? partner : null) : { rows: [], series: [] }),
    [q, view, comparing, partner],
  );

  if (error) return <p className="sx-error" role="alert">{error}</p>;
  if (!index) return <p className="sx-loading">Loading survey data…</p>;

  const pickTheme = (id: string) => setSelected(id);
  const activeView: View = comparing ? 'all' : view;
  const sig = q?.significance;
  const takeaway = comparing
    ? gapTakeaways[q!.pair!.role === 'actual' ? q!.id : q!.pair!.id] ?? PLACEHOLDER
    : (q && takeaways[q.id]) ?? PLACEHOLDER;
  const actualQ = comparing ? (q!.pair!.role === 'actual' ? q! : partner!) : null;
  const preferredQ = comparing ? (actualQ === q ? partner! : q!) : null;

  return (
    <div className="sx">
      <div className="sx-picker">
        <label className="sx-picker__select">
          <span className="sx-label">Question</span>
          <select value={selected} onChange={(e) => pickTheme(e.target.value)}>
            {index.themes.map((t) => (
              <optgroup key={t.id} label={t.label}>
                {t.questions.map((iq) => (
                  <option key={iq.id} value={iq.id}>
                    {iq.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <fieldset className="sx-picker__list">
          <legend className="sx-visually-hidden">Choose a question</legend>
          {index.themes.map((t) => (
            <div key={t.id} className="sx-theme">
              <h3 className="sx-theme__name">{t.label}</h3>
              <ul>
                {t.questions.map((iq) => (
                  <li key={iq.id}>
                    <label className={`sx-option${iq.id === selected ? ' is-selected' : ''}`}>
                      <input
                        type="radio"
                        name={`${uid}-question`}
                        value={iq.id}
                        checked={iq.id === selected}
                        onChange={() => pickTheme(iq.id)}
                      />
                      <span>{iq.label}</span>
                      {iq.significance?.significant && (
                        <span className="sx-dot" title="Significant difference across zones">
                          <span className="sx-visually-hidden"> (significant difference across zones)</span>
                        </span>
                      )}
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </fieldset>
      </div>

      <section className={`sx-panel${loading ? ' is-loading' : ''}`} aria-live="polite" aria-busy={loading}>
        {q && (
          <>
            <div className="sx-controls">
              <fieldset className="sx-seg" disabled={comparing}>
                <legend className="sx-label">Show</legend>
                <div className="sx-seg__track">
                  {(
                    [
                      ['all', 'All providers'],
                      ['zone', 'By HOLC zone (B/C/D)'],
                    ] as const
                  ).map(([v, label]) => (
                    <label key={v} className={`sx-seg__opt${activeView === v ? ' is-on' : ''}`}>
                      <input type="radio" name={`${uid}-view`} value={v} checked={activeView === v} onChange={() => setView(v)} />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>

              {q.pair && (
                <label className="sx-switch">
                  <input type="checkbox" role="switch" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
                  <span className="sx-switch__track" aria-hidden="true" />
                  Preferred vs. actual
                </label>
              )}
            </div>

            <header className="sx-head">
              <h3 className="sx-title">
                {comparing ? `${actualQ!.label} vs. ${preferredQ!.label.charAt(0).toLowerCase()}${preferredQ!.label.slice(1)}` : q.label}
              </h3>
              <p className="sx-desc">{comparing ? 'Each bar is a share of the providers who answered that question.' : q.description}</p>
              <div className="sx-meta">
                <span className="sx-n">
                  {comparing
                    ? `n = ${actualQ!.n.overall} (now), ${preferredQ!.n.overall} (preferred)`
                    : activeView === 'zone'
                      ? `n = ${q.n.B} (B), ${q.n.C} (C), ${q.n.D} (D)`
                      : `n = ${q.n.overall} providers answered`}
                </span>
                {sig?.significant && (
                  <span className="sx-badge">Significant difference across zones (p ≤ {sig.threshold})</span>
                )}
                {sig && !sig.significant && activeView === 'zone' && (
                  <span className="sx-ns">No significant difference across zones (p = {sig.p})</span>
                )}
              </div>
              {comparing && <p className="sx-hint">Zone view is off while comparing.</p>}
            </header>

            {series.length > 1 && (
              <ul className="sx-legend" aria-label="Legend">
                {series.map((s) => (
                  <li key={s.key}>
                    <span className="sx-swatch" style={{ background: s.color }} aria-hidden="true" />
                    {s.name}
                    {activeView === 'zone' && !comparing && <span className="sx-grade">{ZONE_GRADE[s.key]}</span>}
                  </li>
                ))}
              </ul>
            )}

            <SurveyChart
              rows={rows}
              series={series}
              narrow={narrow}
              animate={!reduceMotion}
              describedBy={tableId}
              title={q.label}
            />

            {/* Unagreed takeaways stay "[Placeholder]" in the data file but aren't shown publicly. */}
            {takeaway !== PLACEHOLDER && <p className="sx-takeaway">{takeaway}</p>}
            {!comparing && q.note && <p className="sx-note">{q.note}</p>}
            {comparing && preferredQ!.note && <p className="sx-note">{preferredQ!.note}</p>}
            {activeView === 'zone' && (
              <p className="sx-note">
                HOLC zones are the grades the federal Home Owners’ Loan Corporation gave Seattle neighborhoods in the
                1930s; zone D areas were redlined. “n&lt;5” marks a count hidden to protect respondents.
              </p>
            )}

            <details className="sx-table">
              <summary>Show the numbers as a table</summary>
              <div className="sx-table__scroll">
                <table id={tableId}>
                  <caption className="sx-visually-hidden">{q.label}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Response</th>
                      {series.map((s) => (
                        <th key={s.key} scope="col">
                          {s.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={String(r.label)}>
                        <th scope="row">{String(r.label)}</th>
                        {series.map((s) => {
                          const c = r[`${s.key}__cell`] as SeriesCell;
                          return (
                            <td key={s.key} className={c.state !== 'shown' ? 'is-quiet' : undefined}>
                              {cellText(c)}
                              {c.state === 'shown' && <span className="sx-count"> ({c.count})</span>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <div className="sx-downloads">
              <a href={q.csv} download>
                Download this table (CSV)
              </a>
              {comparing && (
                <a href={partner!.csv} download>
                  Download the comparison question (CSV)
                </a>
              )}
              <a href={index.codebook} download>
                Download codebook
              </a>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
