import { beforeEach, describe, expect, it } from 'vitest';
import { RotaStatus, ShiftResponse, type Shift } from '#src/generated/prisma/client.js';
import {
  deletionOf,
  notificationOf,
  sentUpdateOf,
  shiftDeletion,
  type SentUpdate,
  type ShiftDeletion,
  type ShiftNotification,
} from './shift-notification.js';

const ALEX = '00000000-0000-4000-8000-00000000000a';
const SAM = '00000000-0000-4000-8000-00000000000b';
const NINE = new Date('2026-06-15T09:00:00Z');
const TEN = new Date('2026-06-15T10:00:00Z');
const FIVE = new Date('2026-06-15T17:00:00Z');
const SIX = new Date('2026-06-15T18:00:00Z');
const DELETED_AT = new Date('2026-06-14T12:00:00Z');

const NINE_TO_FIVE_FOR_ALEX = { staffMemberId: ALEX, startsAt: NINE, endsAt: FIVE, untilClose: false };

function shiftOf(record: Partial<Shift>): Shift {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    version: 1,
    venueId: '00000000-0000-4000-8000-000000000002',
    rotaId: '00000000-0000-4000-8000-000000000003',
    departmentId: '00000000-0000-4000-8000-000000000004',
    roleId: '00000000-0000-4000-8000-000000000005',
    notes: null,
    response: ShiftResponse.pending,
    declineReason: null,
    respondedAt: null,
    coverAskedAt: null,
    coverReason: null,
    createdAt: new Date('2026-06-01T12:00:00Z'),
    draftRunId: null,
    ...NINE_TO_FIVE_FOR_ALEX,
    notifiedStaffMemberId: null,
    notifiedStartsAt: null,
    notifiedEndsAt: null,
    notifiedUntilClose: false,
    previousStaffMemberId: null,
    previousStartsAt: null,
    previousEndsAt: null,
    previousUntilClose: false,
    deletedAt: null,
    ...record,
  };
}

const NOTIFIED_NINE_TO_FIVE_FOR_ALEX = {
  notifiedStaffMemberId: ALEX,
  notifiedStartsAt: NINE,
  notifiedEndsAt: FIVE,
  notifiedUntilClose: false,
};

const NOTHING_TO_TELL: ShiftNotification = { notified: null, changed: false, removedFrom: null, previous: null };

describe('notificationOf', () => {
  let notification: ShiftNotification;

  describe.each<{ situation: string; record: Partial<Shift>; rotaStatus: RotaStatus; expected: ShiftNotification }>([
    {
      situation: 'a Shift on a Draft Rota that nobody was told about',
      record: {},
      rotaStatus: RotaStatus.draft,
      expected: NOTHING_TO_TELL,
    },
    {
      situation: 'a Shift added to a Published Rota after it was published',
      record: {},
      rotaStatus: RotaStatus.published,
      expected: { ...NOTHING_TO_TELL, changed: true },
    },
    {
      situation: 'a Published Shift whose staff were told exactly what it is',
      record: NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
      rotaStatus: RotaStatus.published,
      expected: { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX },
    },
    {
      situation: 'a Published Shift that now starts later than its staff were told',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, startsAt: TEN },
      rotaStatus: RotaStatus.published,
      expected: { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, changed: true },
    },
    {
      situation: 'a Published Shift that now ends later than its staff were told',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, endsAt: SIX },
      rotaStatus: RotaStatus.published,
      expected: { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, changed: true },
    },
    {
      situation: 'a Published Shift that switched to Until Close with the same end',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, untilClose: true },
      rotaStatus: RotaStatus.published,
      expected: { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, changed: true },
    },
    {
      situation: 'a Published Until Close Shift whose end moved with the close',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, notifiedUntilClose: true, untilClose: true, endsAt: SIX },
      rotaStatus: RotaStatus.published,
      expected: { ...NOTHING_TO_TELL, notified: { ...NINE_TO_FIVE_FOR_ALEX, untilClose: true } },
    },
    {
      situation: 'a Published Shift reassigned to someone else',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, staffMemberId: SAM },
      rotaStatus: RotaStatus.published,
      expected: {
        ...NOTHING_TO_TELL,
        notified: NINE_TO_FIVE_FOR_ALEX,
        changed: true,
        removedFrom: NINE_TO_FIVE_FOR_ALEX,
      },
    },
    {
      situation: 'a Published Shift deleted after its staff were told',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, deletedAt: DELETED_AT },
      rotaStatus: RotaStatus.published,
      expected: { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, removedFrom: NINE_TO_FIVE_FOR_ALEX },
    },
    {
      situation: 'a deleted Shift whose removal was already sent',
      record: { deletedAt: DELETED_AT },
      rotaStatus: RotaStatus.published,
      expected: NOTHING_TO_TELL,
    },
    {
      situation: 'a Draft Shift whose times differ from a notified copy',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, startsAt: TEN },
      rotaStatus: RotaStatus.draft,
      expected: { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX },
    },
    {
      situation: 'a Shift whose change was sent to the same Staff Member',
      record: {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        previousStaffMemberId: ALEX,
        previousStartsAt: TEN,
        previousEndsAt: SIX,
        previousUntilClose: true,
      },
      rotaStatus: RotaStatus.published,
      expected: {
        ...NOTHING_TO_TELL,
        notified: NINE_TO_FIVE_FOR_ALEX,
        previous: { startsAt: TEN, endsAt: SIX, untilClose: true },
      },
    },
    {
      situation: 'a Shift whose sent change was changed again since',
      record: {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        endsAt: SIX,
        previousStaffMemberId: ALEX,
        previousStartsAt: TEN,
        previousEndsAt: SIX,
      },
      rotaStatus: RotaStatus.published,
      expected: { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, changed: true },
    },
    {
      situation: 'a Shift reassigned to its Staff Member when the change was sent',
      record: {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        previousStaffMemberId: SAM,
        previousStartsAt: NINE,
        previousEndsAt: FIVE,
      },
      rotaStatus: RotaStatus.published,
      expected: { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX },
    },
    {
      situation: 'a Shift reassigned again after its change was sent',
      record: {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        staffMemberId: SAM,
        previousStaffMemberId: ALEX,
        previousStartsAt: TEN,
        previousEndsAt: SIX,
      },
      rotaStatus: RotaStatus.published,
      expected: {
        ...NOTHING_TO_TELL,
        notified: NINE_TO_FIVE_FOR_ALEX,
        changed: true,
        removedFrom: NINE_TO_FIVE_FOR_ALEX,
      },
    },
  ])('when it reads $situation', ({ record, rotaStatus, expected }) => {
    beforeEach(() => {
      notification = notificationOf(shiftOf(record), rotaStatus);
    });

    it('answers what was notified, whether it changed, who it was removed from and the previous times', () => {
      expect(notification).toEqual(expected);
    });
  });
});

describe('sentUpdateOf', () => {
  let update: SentUpdate | null;

  describe.each<{ situation: string; record: Partial<Shift>; rotaStatus: RotaStatus; expected: SentUpdate | null }>([
    { situation: 'a Shift on a Draft Rota', record: {}, rotaStatus: RotaStatus.draft, expected: null },
    {
      situation: 'a Published Shift its staff were told about',
      record: NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
      rotaStatus: RotaStatus.published,
      expected: null,
    },
    {
      situation: 'a Shift added after publishing',
      record: {},
      rotaStatus: RotaStatus.published,
      expected: { nowNotified: NINE_TO_FIVE_FOR_ALEX, notifiedBefore: null, removal: null },
    },
    {
      situation: 'a Shift moved to a later start',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, startsAt: TEN },
      rotaStatus: RotaStatus.published,
      expected: {
        nowNotified: { ...NINE_TO_FIVE_FOR_ALEX, startsAt: TEN },
        notifiedBefore: NINE_TO_FIVE_FOR_ALEX,
        removal: null,
      },
    },
    {
      situation: 'a Shift reassigned to someone else',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, staffMemberId: SAM },
      rotaStatus: RotaStatus.published,
      expected: {
        nowNotified: { ...NINE_TO_FIVE_FOR_ALEX, staffMemberId: SAM },
        notifiedBefore: NINE_TO_FIVE_FOR_ALEX,
        removal: NINE_TO_FIVE_FOR_ALEX,
      },
    },
    {
      situation: 'a Shift deleted after its staff were told',
      record: { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, deletedAt: DELETED_AT },
      rotaStatus: RotaStatus.published,
      expected: { nowNotified: null, notifiedBefore: NINE_TO_FIVE_FOR_ALEX, removal: NINE_TO_FIVE_FOR_ALEX },
    },
    {
      situation: 'a deleted Shift whose removal was already sent',
      record: { deletedAt: DELETED_AT },
      rotaStatus: RotaStatus.published,
      expected: null,
    },
    {
      situation: 'a Shift whose sent change is still what it is',
      record: {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        previousStaffMemberId: ALEX,
        previousStartsAt: TEN,
        previousEndsAt: SIX,
      },
      rotaStatus: RotaStatus.published,
      expected: null,
    },
  ])('when updates are sent for $situation', ({ record, rotaStatus, expected }) => {
    beforeEach(() => {
      update = sentUpdateOf(shiftOf(record), rotaStatus);
    });

    it('works out the new notified and previous copies and any Removed Shift to record', () => {
      expect(update).toEqual(expected);
    });
  });
});

describe('deletionOf', () => {
  let deletion: ShiftDeletion;

  describe.each([
    ['nobody was told about', {}, shiftDeletion.hard],
    ['its staff were told about', NOTIFIED_NINE_TO_FIVE_FOR_ALEX, shiftDeletion.soft],
    [
      'was reassigned after its staff were told',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, staffMemberId: SAM },
      shiftDeletion.soft,
    ],
  ])('when it deletes a Shift %s', (_situation, record, expected) => {
    beforeEach(() => {
      deletion = deletionOf(shiftOf(record));
    });

    it(`deletes it ${expected}`, () => {
      expect(deletion).toBe(expected);
    });
  });
});
