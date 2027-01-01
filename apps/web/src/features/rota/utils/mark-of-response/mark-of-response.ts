import type { ShownResponse } from '@/features/staff-links/utils/shown-response/shown-response';
import type { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';

export const markOfResponse = {
  needsCover: 'needsCover',
  pending: 'notSeen',
  noReply: 'noReply',
  confirmed: 'seen',
} as const satisfies Record<ShownResponse, keyof typeof shiftMarks>;
