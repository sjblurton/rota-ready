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
    venueId: '00000000-0000-4000-8000-000000000002',
    rotaId: '00000000-0000-4000-8000-000000000003',
    departmentId: '00000000-0000-4000-8000-000000000004',
    roleId: '00000000-0000-4000-8000-000000000005',
    notes: null,
    response: ShiftResponse.pending,
    declineReason: null,
    respondedAt: null,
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

  describe.each<[string, Partial<Shift>, RotaStatus, ShiftNotification]>([
    ['a Shift on a Draft Rota that nobody was told about', {}, RotaStatus.draft, NOTHING_TO_TELL],
    [
      'a Shift added to a Published Rota after it was published',
      {},
      RotaStatus.published,
      { ...NOTHING_TO_TELL, changed: true },
    ],
    [
      'a Published Shift whose staff were told exactly what it is',
      NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
      RotaStatus.published,
      { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX },
    ],
    [
      'a Published Shift that now starts later than its staff were told',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, startsAt: TEN },
      RotaStatus.published,
      { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, changed: true },
    ],
    [
      'a Published Shift that now ends later than its staff were told',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, endsAt: SIX },
      RotaStatus.published,
      { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, changed: true },
    ],
    [
      'a Published Shift that switched to Until Close with the same end',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, untilClose: true },
      RotaStatus.published,
      { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, changed: true },
    ],
    [
      'a Published Until Close Shift whose end moved with the close',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, notifiedUntilClose: true, untilClose: true, endsAt: SIX },
      RotaStatus.published,
      { ...NOTHING_TO_TELL, notified: { ...NINE_TO_FIVE_FOR_ALEX, untilClose: true } },
    ],
    [
      'a Published Shift reassigned to someone else',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, staffMemberId: SAM },
      RotaStatus.published,
      {
        ...NOTHING_TO_TELL,
        notified: NINE_TO_FIVE_FOR_ALEX,
        changed: true,
        removedFrom: NINE_TO_FIVE_FOR_ALEX,
      },
    ],
    [
      'a Published Shift deleted after its staff were told',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, deletedAt: DELETED_AT },
      RotaStatus.published,
      { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, removedFrom: NINE_TO_FIVE_FOR_ALEX },
    ],
    [
      'a deleted Shift whose removal was already sent',
      { deletedAt: DELETED_AT },
      RotaStatus.published,
      NOTHING_TO_TELL,
    ],
    [
      'a Draft Shift whose times differ from a notified copy',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, startsAt: TEN },
      RotaStatus.draft,
      { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX },
    ],
    [
      'a Shift whose change was sent to the same Staff Member',
      {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        previousStaffMemberId: ALEX,
        previousStartsAt: TEN,
        previousEndsAt: SIX,
        previousUntilClose: true,
      },
      RotaStatus.published,
      {
        ...NOTHING_TO_TELL,
        notified: NINE_TO_FIVE_FOR_ALEX,
        previous: { startsAt: TEN, endsAt: SIX, untilClose: true },
      },
    ],
    [
      'a Shift whose sent change was changed again since',
      {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        endsAt: SIX,
        previousStaffMemberId: ALEX,
        previousStartsAt: TEN,
        previousEndsAt: SIX,
      },
      RotaStatus.published,
      { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX, changed: true },
    ],
    [
      'a Shift reassigned to its Staff Member when the change was sent',
      {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        previousStaffMemberId: SAM,
        previousStartsAt: NINE,
        previousEndsAt: FIVE,
      },
      RotaStatus.published,
      { ...NOTHING_TO_TELL, notified: NINE_TO_FIVE_FOR_ALEX },
    ],
    [
      'a Shift reassigned again after its change was sent',
      {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        staffMemberId: SAM,
        previousStaffMemberId: ALEX,
        previousStartsAt: TEN,
        previousEndsAt: SIX,
      },
      RotaStatus.published,
      {
        ...NOTHING_TO_TELL,
        notified: NINE_TO_FIVE_FOR_ALEX,
        changed: true,
        removedFrom: NINE_TO_FIVE_FOR_ALEX,
      },
    ],
  ])('when it reads %s', (_situation, record, rotaStatus, expected) => {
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

  describe.each<[string, Partial<Shift>, RotaStatus, SentUpdate | null]>([
    ['a Shift on a Draft Rota', {}, RotaStatus.draft, null],
    ['a Published Shift its staff were told about', NOTIFIED_NINE_TO_FIVE_FOR_ALEX, RotaStatus.published, null],
    [
      'a Shift added after publishing',
      {},
      RotaStatus.published,
      { nowNotified: NINE_TO_FIVE_FOR_ALEX, notifiedBefore: null, removal: null },
    ],
    [
      'a Shift moved to a later start',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, startsAt: TEN },
      RotaStatus.published,
      {
        nowNotified: { ...NINE_TO_FIVE_FOR_ALEX, startsAt: TEN },
        notifiedBefore: NINE_TO_FIVE_FOR_ALEX,
        removal: null,
      },
    ],
    [
      'a Shift reassigned to someone else',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, staffMemberId: SAM },
      RotaStatus.published,
      {
        nowNotified: { ...NINE_TO_FIVE_FOR_ALEX, staffMemberId: SAM },
        notifiedBefore: NINE_TO_FIVE_FOR_ALEX,
        removal: NINE_TO_FIVE_FOR_ALEX,
      },
    ],
    [
      'a Shift deleted after its staff were told',
      { ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX, deletedAt: DELETED_AT },
      RotaStatus.published,
      { nowNotified: null, notifiedBefore: NINE_TO_FIVE_FOR_ALEX, removal: NINE_TO_FIVE_FOR_ALEX },
    ],
    ['a deleted Shift whose removal was already sent', { deletedAt: DELETED_AT }, RotaStatus.published, null],
    [
      'a Shift whose sent change is still what it is',
      {
        ...NOTIFIED_NINE_TO_FIVE_FOR_ALEX,
        previousStaffMemberId: ALEX,
        previousStartsAt: TEN,
        previousEndsAt: SIX,
      },
      RotaStatus.published,
      null,
    ],
  ])('when updates are sent for %s', (_situation, record, rotaStatus, expected) => {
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
