import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

const repositoryRoot = fileURLToPath(new URL('../../../../../..', import.meta.url));
const MODULE_FILES = [
  'apps/api/src/modules/shift-notifications/shift-notification.ts',
  'apps/api/src/modules/shift-notifications/shift-notification-data.ts',
];
const NOT_CHECKED = [
  '**/node_modules/**',
  '**/dist/**',
  'apps/api/src/generated/**',
  'apps/api/prisma/migrations/**',
  'apps/*/__test__/**',
  'apps/web/e2e/**',
  '**/*.test.{ts,tsx}',
  ...MODULE_FILES,
];
const RECORD_MENTION =
  /\b(notified|previous)(StaffMember|StartsAt|EndsAt|UntilClose)|\b(notified|previous)_(staff_member_id|starts_at|ends_at|until_close)\b|\bshiftRemovals?\b|\bShiftRemoval\b|\bshift_removals\b|\bremovals\b/;

function mentionsTheRecord(code: string) {
  return RECORD_MENTION.test(code);
}

function filesMentioningTheRecord() {
  return globSync(['apps/*/{src,scripts}/**/*.{ts,tsx,js}', 'packages/*/src/**/*.ts'], {
    cwd: repositoryRoot,
    exclude: NOT_CHECKED,
  }).filter((file) => mentionsTheRecord(readFileSync(`${repositoryRoot}/${file}`, 'utf8')));
}

describe('the Shift notification record', () => {
  describe('when every file outside its module, data file, migrations and tests is read', () => {
    let files: string[];

    beforeEach(() => {
      files = filesMentioningTheRecord();
    });

    it('finds no mention of the notified or previous columns or Removed Shift rows', () => {
      expect(files).toEqual([]);
    });
  });

  describe.each([
    ['a notified column', 'shift.notifiedStartsAt'],
    ['a notified relation', 'include: { notifiedStaffMember: true }'],
    ['a previous column', '{ previousUntilClose: false }'],
    ['a column in raw SQL', 'SET previous_ends_at = NULL'],
    ['the Removed Shift rows', 'db.shiftRemoval.findMany()'],
    ['the Removed Shift table', 'DELETE FROM shift_removals'],
    ['the Removed Shift relation', 'include: { removals: true }'],
  ])('when code mentions %s', (_mention, code) => {
    let doesMention: boolean;

    beforeEach(() => {
      doesMention = mentionsTheRecord(code);
    });

    it('counts it as a mention of the record', () => {
      expect(doesMention).toBe(true);
    });
  });

  describe.each([
    ['who notified staff', 'notifiedBy.owner'],
    ['the previous times a Staff Link shows', 'const { changed, previous } = notification;'],
    ['a Removed Shift in the API response', 'removedShifts: removed.map(toRemovedShift)'],
  ])('when code mentions %s', (_mention, code) => {
    let doesMention: boolean;

    beforeEach(() => {
      doesMention = mentionsTheRecord(code);
    });

    it("doesn't count it as a mention of the record", () => {
      expect(doesMention).toBe(false);
    });
  });
});
