import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { localDateOf } from '@rota-ready/shared';
import { createClient } from '@supabase/supabase-js';
import { parseStaffLinkKey } from '#src/modules/staff-links/staff-link-token.js';
import { createDb } from '#src/lib/db.js';
import { seedBusyVenue } from './seed-busy-venue.js';
import { isLocalUrl } from './local-only.js';
import { reseedVenueOf } from './reseed.js';
import { seedManagerOfVenueOwnedBy } from './seed-manager.js';
import type { SeedOwner, VenueSeed } from './dev-seeder.js';

const PASSWORD = 'seeded';
const DEV_EMAIL = 'dev@seeded.com';
const MANAGER_EMAIL = 'manager@seeded.com';
const TIME_ZONE = 'Europe/London';

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (copy .env.example to .env)`);
  return value;
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

function localServiceRoleKey() {
  try {
    const status = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], {
      cwd: fileURLToPath(new URL('../../../..', import.meta.url)),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return (JSON.parse(status) as { SERVICE_ROLE_KEY: string }).SERVICE_ROLE_KEY;
  } catch {
    return stop('Could not read the local Supabase keys. Is `pnpm db:start` running?');
  }
}

type CreateConfirmedUserArguments = { supabaseUrl: string; email: string };

async function createConfirmedUser({ supabaseUrl, email }: CreateConfirmedUserArguments) {
  const { data, error } = await createClient(supabaseUrl, localServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (error) stop(`Could not create ${email}: ${error.message}. If it already exists, run \`pnpm db:reset\`.`);
  return data.user;
}

type SignInOrSignUpArguments = { supabaseUrl: string; publishableKey: string; email: string };

async function signInOrSignUp({ supabaseUrl, publishableKey, email }: SignInOrSignUpArguments): Promise<SeedOwner> {
  const auth = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth;
  const signedIn = await auth.signInWithPassword({ email, password: PASSWORD });
  const user = signedIn.data.user ?? (await createConfirmedUser({ supabaseUrl, email }));
  return { id: user.id, email };
}

async function ticketSeedOf(ticket: string): Promise<VenueSeed> {
  const file = new URL(`./tickets/${ticket}.ts`, import.meta.url);
  if (!/^\d+$/.test(ticket) || !existsSync(file)) {
    stop(`No ticket seed for "${ticket}": add apps/api/src/dev-seed/tickets/${ticket}.ts exporting seedVenue.`);
  }
  return ((await import(file.href)) as { seedVenue: VenueSeed }).seedVenue;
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
if (ticket) seeds.push([`${ticket}@seeded.com`, await ticketSeedOf(ticket)]);

const db = createDb(databaseUrl);
const today = localDateOf(process.env.FIXED_NOW ? new Date(process.env.FIXED_NOW) : new Date(), TIME_ZONE);
let failure: unknown = null;
try {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { stdio: 'inherit' });
  for (const [email, seedVenue] of seeds) {
    const owner = await signInOrSignUp({ supabaseUrl, publishableKey, email });
    await reseedVenueOf({ db, staffLinkKey }, { owner, seedVenue, today });
    console.log(`Seeded ${email} (password: ${PASSWORD})`);
    if (email === DEV_EMAIL) {
      const manager = await signInOrSignUp({ supabaseUrl, publishableKey, email: MANAGER_EMAIL });
      await seedManagerOfVenueOwnedBy({ db, staffLinkKey }, owner, manager);
      console.log(`Seeded ${MANAGER_EMAIL}, a Manager of ${DEV_EMAIL}'s Venue (password: ${PASSWORD})`);
    }
  }
} catch (error) {
  failure = error;
}
await db.$disconnect();
if (failure) {
  console.error(failure);
  stop(
    'The migrations or the seed failed against this database. If another branch left it in a state this branch cannot seed, run `pnpm db:reset` (it wipes every local User and Venue), then `pnpm db:seed`.',
  );
}
