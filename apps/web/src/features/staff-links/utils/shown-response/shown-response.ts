import { shiftResponseSchema, type ShiftResponse } from '@rota-ready/shared';

export type ShownResponse = ShiftResponse | 'noReply';

export function shownResponse(response: ShiftResponse, hasStarted: boolean): ShownResponse {
  return hasStarted && response === shiftResponseSchema.enum.pending ? 'noReply' : response;
}
