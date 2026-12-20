import { shiftResponseSchema, type ShiftResponse } from '@rota-ready/shared';

export type ShownResponse = ShiftResponse | 'noReply';

export function shownResponse(response: ShiftResponse, started: boolean): ShownResponse {
  return started && response === shiftResponseSchema.enum.pending ? 'noReply' : response;
}
