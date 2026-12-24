import { shiftResponseSchema, type Shift } from '@rota-ready/shared';

export type ShownResponse = 'pending' | 'confirmed' | 'needsCover' | 'noReply';

export type AnsweredShift = Pick<Shift, 'response' | 'started'> & { coverRequest?: object | undefined };

export function shownResponse({ response, started, coverRequest }: AnsweredShift): ShownResponse {
  if (coverRequest || response === shiftResponseSchema.enum.declined) {
    return 'needsCover';
  }
  return started && response === shiftResponseSchema.enum.pending ? 'noReply' : response;
}
