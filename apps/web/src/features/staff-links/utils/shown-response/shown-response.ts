import { shiftResponse, type Shift } from '@rota-ready/shared';

export type ShownResponse = 'pending' | 'confirmed' | 'needsCover' | 'noReply';

export type AnsweredShift = Pick<Shift, 'response' | 'started'> & { coverRequest?: object | undefined };

export function shownResponse({ response, started, coverRequest }: AnsweredShift): ShownResponse {
  if (coverRequest) {
    return 'needsCover';
  }
  if (response === shiftResponse.confirmed) {
    return response;
  }
  return started ? 'noReply' : 'pending';
}
