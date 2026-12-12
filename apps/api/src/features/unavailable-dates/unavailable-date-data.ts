import type { UnavailableDate } from '@rota-ready/shared';
import { localDateOfColumn } from '#src/lib/local-date-column.js';

export const unavailableDateColumns = {
  id: true,
  staffMemberId: true,
  firstDate: true,
  lastDate: true,
  note: true,
} as const;

interface UnavailableDateRow {
  id: string;
  staffMemberId: string;
  firstDate: Date;
  lastDate: Date;
  note: string | null;
}

export function unavailableDateOf({
  id,
  staffMemberId,
  firstDate,
  lastDate,
  note,
}: UnavailableDateRow): UnavailableDate {
  return {
    id,
    staffMemberId,
    firstDate: localDateOfColumn(firstDate),
    lastDate: localDateOfColumn(lastDate),
    note,
  };
}
