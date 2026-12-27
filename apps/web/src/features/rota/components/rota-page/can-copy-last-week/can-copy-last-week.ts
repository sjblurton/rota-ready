import { rotaStatus, type Rota } from '@rota-ready/shared';

type CanCopyLastWeekInput = Pick<Rota, 'status' | 'shifts' | 'lastWeekHasShifts'>;

export function canCopyLastWeek({ status, shifts, lastWeekHasShifts }: CanCopyLastWeekInput) {
  return status === rotaStatus.draft && shifts.length === 0 && lastWeekHasShifts !== false;
}
