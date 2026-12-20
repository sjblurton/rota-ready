import { zonedTimeToUtc } from '@rota-ready/shared';
import { seedRedLion } from '#src/ready-made-venue/red-lion.js';
import type { VenueSeed } from '#src/dev-seed/seeder/dev-seeder.js';

const TIME_ZONE = 'Europe/London';

export const seedBusyVenue: VenueSeed = async (seeder, owner, today) => {
  const venue = await seedRedLion(seeder, { owner, today });
  await seeder.addOperatorRecords(
    venue,
    owner,
    zonedTimeToUtc({ localDate: today, time: '12:00', timeZone: TIME_ZONE }),
  );
};
