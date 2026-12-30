import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import { createUser } from '#test/seed.js';
import { allowSlowHooks } from '#test/slow-hooks.js';
import { copyVenue, COPIED_VENUE_TABLES, SKIPPED_VENUE_TABLES } from '#src/modules/demo-templates/copy-venue.js';
import { readVenueRows, type VenueRows } from '#src/modules/demo-templates/copy-venue-data.js';

type TestApp = Awaited<ReturnType<typeof startTestAppOnBusyVenue>>;
type Row = Record<string, unknown>;

function rowsOfTable(rows: VenueRows, table: string): Row[] {
  const key = table.replaceAll(/_(\w)/g, (_, letter: string) => letter.toUpperCase());
  return (rows as unknown as Record<string, Row[] | undefined>)[key] ?? [];
}

function labelsOf(rows: VenueRows) {
  const labels = new Map<unknown, string>([[rows.venue.id, 'the Venue']]);
  const label = (id: unknown) => labels.get(id) ?? String(id);
  for (const { id, name } of rows.departments) {
    labels.set(id, `Department ${name}`);
  }
  for (const { id, name } of rows.roles) {
    labels.set(id, `Role ${name}`);
  }
  for (const { id, name } of rows.staffMembers) {
    labels.set(id, `Staff Member ${name}`);
  }
  for (const { id, departmentId, weekStart } of rows.rotas) {
    labels.set(id, `Rota ${label(departmentId)} ${weekStart.toISOString()}`);
  }
  for (const { id, staffMemberId, startsAt, deletedAt } of rows.shifts) {
    labels.set(id, `Shift ${label(staffMemberId)} ${startsAt.toISOString()} ${String(deletedAt)}`);
  }
  for (const { id, date } of rows.specialDays) {
    labels.set(id, `Special Day ${date.toISOString()}`);
  }
  for (const { id, specialDayId, departmentId } of rows.specialDayDepartments) {
    labels.set(id, `${label(specialDayId)} ${label(departmentId)}`);
  }
  return labels;
}

function withoutIds(rows: VenueRows, table: string) {
  const labels = labelsOf(rows);
  return rowsOfTable(rows, table)
    .map(({ id: _id, staffLinkTokenHash: _hash, staffLinkTokenCiphertext: _ciphertext, draftRunId: _run, ...row }) =>
      JSON.stringify(Object.fromEntries(Object.entries(row).map(([key, value]) => [key, labels.get(value) ?? value]))),
    )
    .toSorted();
}

function idsIn(rows: VenueRows) {
  return [rows.venue, ...COPIED_VENUE_TABLES.flatMap((table) => rowsOfTable(rows, table))].flatMap((row) =>
    'id' in row ? [String(row.id)] : [],
  );
}

function tokenHashesIn(rows: VenueRows) {
  return rows.staffMembers.flatMap(({ staffLinkTokenHash }) => (staffLinkTokenHash ? [staffLinkTokenHash] : []));
}

allowSlowHooks();

describe('copying a Venue', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue('2026-01-07');
  });

  afterEach(() => app.close());

  describe('when the busy Venue is copied', () => {
    let source: VenueRows;
    let copy: VenueRows;

    beforeEach(async () => {
      const { venueId } = await app.db.venueMember.findUniqueOrThrow({ where: { userId: DEV_USER.id } });
      const shift = await app.db.shift.findFirstOrThrow({ where: { venueId } });
      await app.db.shiftRemoval.create({
        data: {
          shiftId: shift.id,
          staffMemberId: shift.staffMemberId,
          startsAt: shift.startsAt,
          endsAt: shift.endsAt,
        },
      });
      const owner = await createUser(app.db);
      const copyId = await app.db.$transaction(
        (tx) => copyVenue(tx, { venueId, ownerUserId: owner.id, staffLinkKey: randomBytes(32) }),
        { timeout: 30_000 },
      );
      source = await readVenueRows(app.db, venueId);
      copy = await readVenueRows(app.db, copyId);
    });

    it('keeps every row of every copied table', () => {
      const emptyTables = COPIED_VENUE_TABLES.filter((table) => rowsOfTable(source, table).length === 0);
      expect(emptyTables).toEqual([]);
      for (const table of COPIED_VENUE_TABLES) {
        expect(withoutIds(copy, table), table).toEqual(withoutIds(source, table));
      }
    });

    it('keeps every setting of the Venue', () => {
      const { id: _sourceId, createdAt: _sourceCreatedAt, ...sourceSettings } = source.venue;
      const { id: _copyId, createdAt: _copyCreatedAt, ...copySettings } = copy.venue;
      expect(copySettings).toEqual(sourceSettings);
    });

    it('gives every row a new ID', () => {
      const sourceIds = new Set(idsIn(source));
      expect(idsIn(copy).filter((id) => sourceIds.has(id))).toEqual([]);
    });

    it('gives every Staff Link a new token', () => {
      const sourceHashes = new Set(tokenHashesIn(source));
      expect(tokenHashesIn(copy)).toHaveLength(sourceHashes.size);
      expect(tokenHashesIn(copy).filter((hash) => sourceHashes.has(hash))).toEqual([]);
    });
  });

  describe('when the database is asked which tables belong to a Venue', () => {
    let tables: string[];

    beforeEach(async () => {
      const rows = await app.db.$queryRaw<{ name: string }[]>`
        WITH RECURSIVE venue_tables(relation) AS (
          SELECT 'venues'::regclass::oid
          UNION
          SELECT conrelid FROM pg_constraint, venue_tables WHERE contype = 'f' AND confrelid = relation
        )
        SELECT relation::regclass::text AS name FROM venue_tables WHERE relation <> 'venues'::regclass`;
      tables = rows.map(({ name }) => name);
    });

    it('finds each one either copied or skipped', () => {
      expect(tables.toSorted()).toEqual([...COPIED_VENUE_TABLES, ...SKIPPED_VENUE_TABLES].toSorted());
    });
  });
});
