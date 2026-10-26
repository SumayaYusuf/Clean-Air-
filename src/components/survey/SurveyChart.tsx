import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

// One row per response category; each series reads `${key}` (percent, 0 when
// hidden) plus `${key}__cell` for the label, tooltip and table.
export interface SeriesCell {
  pct: number | null;
  count: number | null;
  n: number;
  state: 'shown' | 'suppressed' | 'not-asked';
}

export interface Series {
  key: string;
  name: string;
  color: string;
}

export type Row = { label: string } & Record<string, SeriesCell | number | string>;

const INK = '#0B3B43';
const MUTED = '#4F6B71'; // 5.6:1 on white
const GRID = '#E3ECEE';

interface Props {
  rows: Row[];
  series: Series[];
  narrow: boolean;
  animate: boolean;
  describedBy: string;
  title: string;
}

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if ((line + ' ' + word).trim().length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines;
}

function CategoryTick({ x, y, payload, width, narrow }: any) {
  const lines = wrap(String(payload.value), narrow ? 16 : 28);
  const lh = 17;
  return (
    <text x={x - 10} y={y - ((lines.length - 1) * lh) / 2} textAnchor="end" fill={INK} fontSize={narrow ? 13 : 14}>
      {lines.map((l, i) => (
        <tspan key={i} x={x - 10} dy={i === 0 ? 4 : lh}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

function valueLabel(cell: SeriesCell | undefined): string {
  if (!cell) return '';
  if (cell.state === 'suppressed') return 'n<5';
  if (cell.state === 'not-asked') return 'not asked';
  return `${Math.round(cell.pct ?? 0)}%`;
}

function makeLabel(seriesKey: string, rows: Row[]) {
  return function BarLabel(props: any) {
    const { x, y, width, height, index } = props;
    const cell = rows[index]?.[`${seriesKey}__cell`] as SeriesCell | undefined;
    const text = valueLabel(cell);
    const quiet = cell?.state !== 'shown';
    return (
      <text
        x={x + width + 6}
        y={y + height / 2}
        dominantBaseline="central"
        fill={quiet ? MUTED : INK}
        fontSize={13}
        fontStyle={quiet ? 'italic' : 'normal'}
        fontWeight={quiet ? 400 : 500}
      >
        {text}
      </text>
    );
  };
}

function ChartTooltip({ active, payload, label, series }: any) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as Row;
  return (
    <div className="sx-tooltip">
      <p className="sx-tooltip__label">{label}</p>
      <ul>
        {series.map((s: Series) => {
          const cell = row[`${s.key}__cell`] as SeriesCell;
          return (
            <li key={s.key}>
              <span className="sx-swatch" style={{ background: s.color }} aria-hidden="true" />
              <span>{s.name}</span>
              <strong>
                {cell.state === 'shown'
                  ? `${cell.pct}% (${cell.count} of ${cell.n})`
                  : cell.state === 'suppressed'
                    ? 'n<5, suppressed'
                    : 'not asked'}
              </strong>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function SurveyChart({ rows, series, narrow, animate, describedBy, title }: Props) {
  const barSize = series.length === 1 ? 20 : series.length === 2 ? 15 : 12;
  const band = series.length * (barSize + 2) + (narrow ? 22 : 26);
  const height = rows.length * band + 36;
  const yWidth = narrow ? 118 : 210;

  return (
    <div className="sx-chart" role="img" aria-label={`${title}. Bar chart; the table below lists every value.`} aria-describedby={describedBy}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 4, right: narrow ? 64 : 80, bottom: 4, left: 0 }}
          barGap={2}
          barCategoryGap={narrow ? 11 : 13}
        >
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis
            type="number"
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fill: MUTED, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={yWidth}
            interval={0}
            tick={<CategoryTick narrow={narrow} />}
            axisLine={{ stroke: '#9CCBD3' }}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: '#E3F5F7', opacity: 0.6 }}
            content={<ChartTooltip series={series} />}
            isAnimationActive={false}
          />
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.name}
              fill={s.color}
              barSize={barSize}
              radius={[0, 4, 4, 0]}
              isAnimationActive={animate}
              animationDuration={450}
            >
              <LabelList dataKey={s.key} content={makeLabel(s.key, rows)} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
