export interface OpeningPeriod {
  opensAt: string;
  closesAt: string;
}

export interface OpeningPeriodsForm {
  periods: OpeningPeriod[];
  departments: { periods: OpeningPeriod[] }[];
}

export type PeriodsName = 'periods' | `departments.${number}.periods`;

export interface PeriodFieldProps {
  name: PeriodsName;
  index: number;
}
