import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { localDateOf } from '@rota-ready/shared';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { parseStaffLinkKey } from '#src/modules/staff-links/staff-link-token.js';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';
import { createDb } from '#src/lib/db.js';
import { seedBusyVenue } from './seed-busy-venue.js';
import { isLocalUrl } from './local-only.js';
import { reseedVenueOf } from './reseed.js';
import { seedManagerOfVenueOwnedBy } from '#src/dev-seed/accounts/seed-manager.js';
import { DEV_EMAIL, MANAGER_EMAIL, SEEDED_PASSWORD } from '#src/dev-seed/accounts/seeded-logins.js';
import type { SeedOwner, VenueSeed } from '#src/dev-seed/seeder/dev-seeder.js';

const TIME_ZONE = 'Europe/London';

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set (copy .env.example to .env)`);
  }
  return value;
}

function stop(message: string): never {
  scriptLog.error(message);
  process.exit(1);
}

const localKeysSchema = z.object({ SERVICE_ROLE_KEY: z.string() });

const ticketSeedModuleSchema = z.object({
  seedVenue: z.custom<VenueSeed>((value) => typeof value === 'function'),
});

function localServiceRoleKey() {
  try {
    const status = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], {
      cwd: fileURLToPath(new URL('../../../..', import.meta.url)),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return localKeysSchema.parse(JSON.parse(status)).SERVICE_ROLE_KEY;
  } catch {
    return stop('Could not read the local Supabase keys. Is `pnpm db:start` running?');
  }
}

type CreateConfirmedUserArguments = { supabaseUrl: string; email: string };

async function createConfirmedUser({ supabaseUrl, email }: CreateConfirmedUserArguments) {
  const { data, error } = await createClient(supabaseUrl, localServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin.createUser({ email, password: SEEDED_PASSWORD, email_confirm: true });
  if (error) {
    stop(`Could not create ${email}: ${error.message}. If it already exists, run \`pnpm db:reset\`.`);
  }
  return data.user;
}

async function signInOrSignUp(email: string): Promise<SeedOwner> {
  const auth = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth;
  const signedIn = await auth.signInWithPassword({ email, password: SEEDED_PASSWORD });
  const user = signedIn.data.user ?? (await createConfirmedUser({ supabaseUrl, email }));
  return { id: user.id, email };
}

async function ticketSeedOf(ticket: string): Promise<VenueSeed> {
  const file = new URL(`tickets/${ticket}.ts`, import.meta.url);
  if (!/^\d+$/.test(ticket) || !existsSync(file)) {
    stop(`No ticket seed for "${ticket}": add apps/api/src/dev-seed/tickets/${ticket}.ts exporting seedVenue.`);
  }
  const loaded: unknown = await import(file.href);
  return ticketSeedModuleSchema.parse(loaded).seedVenue;
}

const databaseUrl = requiredEnv('DATABASE_URL');
const supabaseUrl = requiredEnv('SUPABASE_URL');
if (!isLocalUrl(databaseUrl) || !isLocalUrl(supabaseUrl)) {
  stop('The dev seed only runs against local Supabase: DATABASE_URL and SUPABASE_URL must point at this machine.');
}
const publishableKey = requiredEnv('VITE_SUPABASE_PUBLISHABLE_KEY');
const staffLinkKey = parseStaffLinkKey(requiredEnv('STAFF_LINK_KEY'));
const [ticket] = process.argv.slice(2);
const seeds: [string, VenueSeed][] = [[DEV_EMAIL, seedBusyVenue]];
if (ticket) {
  seeds.push([`${ticket}@seeded.com`, await ticketSeedOf(ticket)]);
}

const db = createDb(databaseUrl);
const today = localDateOf(process.env.FIXED_NOW ? new Date(process.env.FIXED_NOW) : new Date(), TIME_ZONE);
let failure: unknown = null;
async function migrateAndSeed() {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { stdio: 'inherit' });
  for (const [email, seedVenue] of seeds) {
    const owner = await signInOrSignUp(email);
    await reseedVenueOf({ db, staffLinkKey }, { owner, seedVenue, today });
    scriptLog.info(`Seeded ${email} (password: ${SEEDED_PASSWORD})`);
    if (email !== DEV_EMAIL) {
      continue;
    }
    const manager = await signInOrSignUp(MANAGER_EMAIL);
    await seedManagerOfVenueOwnedBy({ db, staffLinkKey }, owner, manager);
    scriptLog.info(`Seeded ${MANAGER_EMAIL}, a Manager of ${DEV_EMAIL}'s Venue (password: ${SEEDED_PASSWORD})`);
  }
}

try {
  await migrateAndSeed();
} catch (error) {
  failure = error;
}
await db.$disconnect();
if (failure) {
  scriptLog.error(failure);
  stop(
    'The migrations or the seed failed against this database. If another branch left it in a state this branch cannot seed, run `pnpm db:reset` (it wipes every local User and Venue), then `pnpm db:seed`.',
  );
}
