import { rotaStatus, type Rota } from '@rota-ready/shared';

type CanCopyLastWeekInput = Pick<Rota, 'status' | 'shifts' | 'hasEarlierShifts'>;

export function canCopyLastWeek({ status, shifts, hasEarlierShifts }: CanCopyLastWeekInput) {
  return status === rotaStatus.draft && shifts.length === 0 && hasEarlierShifts !== false;
}
