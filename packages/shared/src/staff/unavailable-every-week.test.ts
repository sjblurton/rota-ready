import { beforeEach, describe, expect, it } from 'vitest';
import {
  unavailableEveryWeekRequestSchema,
  type UnavailableEveryWeekForm,
  type UnavailableEveryWeekRequest,
} from './unavailable-every-week.js';

describe('unavailableEveryWeekRequestSchema', () => {
  describe.each<{ case: string; form: UnavailableEveryWeekForm }>([
    { case: 'all day', form: { days: 'tuesday', time: 'all_day', startsAt: '', endsAt: '' } },
    { case: 'before a time', form: { days: 'monday_to_friday', time: 'before', startsAt: '', endsAt: '12:00' } },
    { case: 'after a time', form: { days: 'every_day', time: 'after', startsAt: '22:00', endsAt: '' } },
    { case: 'between two times', form: { days: 'saturday', time: 'between', startsAt: '09:00', endsAt: '13:30' } },
  ])('when the form sends $case to the API', ({ form }) => {
    let sent: UnavailableEveryWeekRequest;

    beforeEach(() => {
      sent = unavailableEveryWeekRequestSchema.parse(form);
    });

    it('parses to the same request again, so the API accepts it', () => {
      expect(unavailableEveryWeekRequestSchema.safeParse(sent)).toEqual({ success: true, data: sent });
    });
  });
});
