import { randomBytes } from 'node:crypto';
import { inject } from 'vitest';
import { cloneBusyVenueTemplate } from './busy-venue-template.js';
import { databaseUrlOnServer, withClient } from './fresh-database.js';
import { startTestApp } from './test-app.js';

export { DEV_USER } from './busy-venue-template.js';

function serverUrl() {
  return process.env.DATABASE_URL ?? '';
}

export async function startTestAppOnBusyVenue(
  today: string,
  { operatorEmails = [] }: { operatorEmails?: readonly string[] } = {},
) {
  const run = inject('runName');
  const database = `${run}_clone_${randomBytes(6).toString('hex')}`;

  function dropClone() {
    return withClient(databaseUrlOnServer({ serverUrl: serverUrl(), database: 'postgres' }), (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(database)} WITH (FORCE)`),
    );
  }

  await cloneBusyVenueTemplate({ serverUrl: serverUrl(), run, today, database });
  try {
    const app = await startTestApp({
      databaseUrl: databaseUrlOnServer({ serverUrl: serverUrl(), database }),
      operatorEmails,
    });
    async function close() {
      try {
        await app.close();
      } finally {
        await dropClone();
      }
    }
    return { ...app, close };
  } catch (error) {
    await dropClone();
    throw error;
  }
}
