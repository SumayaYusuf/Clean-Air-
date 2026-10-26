// Shapes of the aggregate files written by scripts/prep_survey_data.py.

export type Group = 'overall' | 'B' | 'C' | 'D';
export const ZONES = ['B', 'C', 'D'] as const;

export interface Cell {
  count: number | null;
  pct: number | null;
  suppressed: boolean;
}

export interface Category {
  key: string;
  label: string;
  values: Record<Group, Cell>;
}

export interface Significance {
  question: string;
  p: number;
  significant: boolean;
  test: string;
  threshold: number;
}

export interface Pair {
  id: string;
  role: 'actual' | 'preferred';
}

export interface Question {
  id: string;
  theme: string;
  label: string;
  description: string;
  type: 'single' | 'multi';
  n: Record<Group, number>;
  categories: Category[];
  note: string | null;
  pair: Pair | null;
  significance: Significance | null;
  csv: string;
}

export interface IndexQuestion {
  id: string;
  label: string;
  type: 'single' | 'multi';
  pair: Pair | null;
  significance: Significance | null;
}

export interface SurveyIndex {
  meta: {
    title: string;
    place: string;
    year: number;
    n: number;
    zones: Record<'B' | 'C' | 'D', number>;
    suppressionThreshold: number;
    significanceThreshold: number;
    source: string;
  };
  themes: { id: string; label: string; file: string; questions: IndexQuestion[] }[];
  codebook: string;
}
