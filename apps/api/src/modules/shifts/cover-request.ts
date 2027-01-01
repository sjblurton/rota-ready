import type { RotaStatus } from '@rota-ready/shared';
import type { Shift } from '#src/generated/prisma/client.js';
import { notificationOf } from '#src/modules/shift-notifications/shift-notification.js';

type CoverColumns = Pick<Shift, 'coverAskedAt' | 'respondedAt'>;

export function isAskedForCover({ coverAskedAt, respondedAt }: CoverColumns) {
  return coverAskedAt !== null && coverAskedAt.getTime() === respondedAt?.getTime();
}

export function isCoverStillAsked(shift: Shift, rotaStatus: RotaStatus) {
  return isAskedForCover(shift) && !notificationOf(shift, rotaStatus).changed;
}
