import { rotaStatus } from '@rota-ready/shared';

interface CanCopyLastWeekInput {
  status: string;
  shifts: unknown[];
}

export function canCopyLastWeek({ status, shifts }: CanCopyLastWeekInput) {
  return status === rotaStatus.draft && shifts.length === 0;
}
