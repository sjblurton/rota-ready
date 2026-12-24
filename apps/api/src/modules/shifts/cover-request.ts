import { ShiftResponse, type Shift } from '#src/generated/prisma/client.js';

type CoverColumns = Pick<Shift, 'response' | 'coverAskedAt' | 'respondedAt'>;

export function isAskedForCover({ coverAskedAt, respondedAt }: Omit<CoverColumns, 'response'>) {
  return coverAskedAt !== null && coverAskedAt.getTime() === respondedAt?.getTime();
}

export function isNeedingCover(shift: CoverColumns) {
  return shift.response === ShiftResponse.declined || isAskedForCover(shift);
}
