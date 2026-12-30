import { randomBytes, randomUUID } from 'node:crypto';
import { pino } from 'pino';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { createDemoTemplates, type DemoTemplates } from '#src/modules/demo-templates/demo-template-service.js';
import type { Seeder, SeedOwner } from '#src/ready-made-venue/seeder.js';

const MONDAY_MORNING = '2026-06-01T08:00:00.000Z';
const SUNDAY_NIGHT = '2026-06-07T22:30:00.000Z';
const MONDAY_IN_LONDON_STILL_SUNDAY_IN_UTC = '2026-06-07T23:30:00.000Z';

async function smallPlan(seeder: Seeder, { owner, today }: { owner: SeedOwner; today: string }) {
  seeder.setClock(new Date(`${today}T10:00:00.000Z`));
  return seeder.createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
}

describe('the demo templates', () => {
  let app: TestApp;
  let now: Date;
  let isBuildBroken: boolean;
  let templates: DemoTemplates;

  function setClock(instant: string) {
    now = new Date(instant);
  }

  function templatesOfOneProcess() {
    return createDemoTemplates({
      db: app.db,
      clock: { now: () => now },
      staffLinkKey: randomBytes(32),
      logger: pino({ enabled: false }),
      plan: async (seeder, request) => {
        const venue = await smallPlan(seeder, request);
        if (isBuildBroken) {
          throw new Error('The build broke');
        }
        return venue;
      },
    });
  }

  function settled(asked: DemoTemplates) {
    return vi.waitFor(
      async () => {
        const template = await asked.readyOrPrepare();
        expect(template.status).not.toBe('preparing');
        return template;
      },
      { timeout: 5000, interval: 20 },
    );
  }

  function venueIds() {
    return app.db.venue.findMany({ select: { id: true } }).then((venues) => venues.map(({ id }) => id));
  }

  beforeEach(async () => {
    app = await startTestApp();
    isBuildBroken = false;
    setClock(MONDAY_MORNING);
    templates = templatesOfOneProcess();
  });

  afterEach(() => app.close());

  describe('when one was built on Monday and it is asked for on Sunday night', () => {
    let first: string[];
    let status: string;

    beforeEach(async () => {
      await settled(templates);
      first = await venueIds();
      setClock(SUNDAY_NIGHT);
      status = (await templates.readyOrPrepare()).status;
    });

    it('is ready at once', () => {
      expect(status).toBe('ready');
    });

    it('keeps the same Venue', async () => {
      expect(await venueIds()).toEqual(first);
    });
  });

  describe('when a new Week has started in London but not yet in UTC', () => {
    let realVenueId: string;
    let lastWeeksVenueIds: string[];

    beforeEach(async () => {
      const owner = await createUser(app.db);
      realVenueId = (await createVenueFor(app.db, owner.id)).id;
      await settled(templates);
      lastWeeksVenueIds = (await venueIds()).filter((id) => id !== realVenueId);
      setClock(MONDAY_IN_LONDON_STILL_SUNDAY_IN_UTC);
      await settled(templates);
      await vi.waitFor(async () => expect(await app.db.demoTemplate.count()).toBe(1));
    });

    it('builds the template of the new Week', async () => {
      const [template] = await app.db.demoTemplate.findMany();
      expect(template?.weekStart.toISOString()).toBe('2026-06-08T00:00:00.000Z');
    });

    it('removes the template of the old Week, and only that', async () => {
      const left = await venueIds();
      expect(left).toContain(realVenueId);
      expect(left).not.toContain(lastWeeksVenueIds[0]);
      expect(left).toHaveLength(2);
    });
  });

  describe('when two API processes are each asked twice at the same time', () => {
    beforeEach(async () => {
      const other = templatesOfOneProcess();
      await Promise.all([templates, other, templates, other].map((asked) => asked.readyOrPrepare()));
      await settled(templates);
      await settled(other);
    });

    it('builds one Venue', async () => {
      expect(await venueIds()).toHaveLength(1);
    });

    it('records one template', async () => {
      expect(await app.db.demoTemplate.count()).toBe(1);
    });
  });

  describe('when the build fails partway', () => {
    let status: string;

    beforeEach(async () => {
      isBuildBroken = true;
      status = (await settled(templates)).status;
    });

    it('says the build failed', () => {
      expect(status).toBe('failed');
    });

    it('leaves no Venue behind', async () => {
      expect(await venueIds()).toEqual([]);
    });

    describe('when it is asked again within a minute', () => {
      beforeEach(async () => {
        isBuildBroken = false;
        setClock('2026-06-01T08:00:59.000Z');
        status = (await templates.readyOrPrepare()).status;
      });

      it('still says the build failed', () => {
        expect(status).toBe('failed');
      });
    });

    describe('when it is asked again after a minute', () => {
      beforeEach(async () => {
        isBuildBroken = false;
        setClock('2026-06-01T08:01:00.000Z');
        status = (await settled(templates)).status;
      });

      it('builds the template', () => {
        expect(status).toBe('ready');
      });
    });
  });

  describe('when the process died partway through a build', () => {
    let halfBuiltVenueId: string;

    beforeEach(async () => {
      const ownerUserId = randomUUID();
      await createUser(app.db, { id: ownerUserId });
      halfBuiltVenueId = (await createVenueFor(app.db, ownerUserId)).id;
      await app.db.demoTemplate.create({ data: { weekStart: new Date('2026-06-01T00:00:00Z'), ownerUserId } });
      await settled(templates);
    });

    it('removes the half-built Venue and builds a whole one', async () => {
      const left = await venueIds();
      expect(left).toHaveLength(1);
      expect(left).not.toContain(halfBuiltVenueId);
    });
  });
});
