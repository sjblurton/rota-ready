import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';
import { databaseUrlOnServer, withClient, withSecurityBaselineLock } from '#test/fresh-database.js';

const NO_DIFFERENCE = 0;
const DIFFERENCE = 2;

const apiRoot = fileURLToPath(new URL('..', import.meta.url));
const prismaSchemaPath = fileURLToPath(new URL('../prisma/schema.prisma', import.meta.url));

const removalOnlyStatement = [
  /^DROP (TABLE|INDEX|TYPE) "[^"]+"$/,
  /^ALTER TABLE "[^"]+" (DROP (COLUMN|CONSTRAINT) "[^"]+",\s*)*DROP (COLUMN|CONSTRAINT) "[^"]+"$/,
];

function statementsOf(script: string) {
  return script
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

function isRemovalOnly(statement: string) {
  return removalOnlyStatement.some((pattern) => pattern.test(statement));
}

function diffMigrationsAgainstSchema(shadowDatabaseUrl: string) {
  const diff = spawnSync(
    'pnpm',
    [
      'exec',
      'prisma',
      'migrate',
      'diff',
      '--from-migrations',
      'prisma/migrations',
      '--to-schema',
      prismaSchemaPath,
      '--script',
      '--exit-code',
    ],
    {
      cwd: apiRoot,
      env: { ...process.env, SHADOW_DATABASE_URL: shadowDatabaseUrl },
      encoding: 'utf8',
    },
  );
  if (diff.error) {
    throw diff.error;
  }
  if (diff.status === NO_DIFFERENCE) {
    return [];
  }
  if (diff.status !== DIFFERENCE) {
    throw new Error(`prisma migrate diff failed:\n${diff.stdout}${diff.stderr}`);
  }
  return statementsOf(diff.stdout);
}

async function compareMigrationsWithSchema(serverUrl: string) {
  const shadowDatabase = `rota_ready_migration_check_${randomBytes(6).toString('hex')}`;
  const shadowDatabaseUrl = databaseUrlOnServer({ serverUrl, database: shadowDatabase });
  const adminUrl = databaseUrlOnServer({ serverUrl, database: 'postgres' });
  await withClient(adminUrl, (admin) => admin.query(`CREATE DATABASE ${admin.escapeIdentifier(shadowDatabase)}`));
  try {
    const statements = await withSecurityBaselineLock(serverUrl, () =>
      Promise.resolve(diffMigrationsAgainstSchema(shadowDatabaseUrl)),
    );
    return {
      drift: statements.filter((statement) => !isRemovalOnly(statement)),
      waitingToBeDropped: statements.filter(isRemovalOnly),
    };
  } finally {
    await withClient(adminUrl, (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(shadowDatabase)} WITH (FORCE)`),
    );
  }
}

const serverUrl = process.env.DATABASE_URL;
if (!serverUrl) {
  throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
}

const { drift, waitingToBeDropped } = await compareMigrationsWithSchema(serverUrl);

if (waitingToBeDropped.length > 0) {
  scriptLog.info(
    'The migrations still create these, but schema.prisma no longer declares them. Drop them in a later PR, once the API without them is deployed (ADR-0006):',
  );
  for (const statement of waitingToBeDropped) {
    scriptLog.info(`  ${statement};`);
  }
}

if (drift.length > 0) {
  scriptLog.info(
    '::error::The migrations do not produce schema.prisma. This SQL would bring them in line; add it as a migration, or change schema.prisma to match:',
  );
  for (const statement of drift) {
    scriptLog.info(`${statement};`);
  }
  process.exit(1);
}

scriptLog.info(
  waitingToBeDropped.length > 0
    ? 'Apart from those, the migrations produce schema.prisma.'
    : 'The migrations produce schema.prisma.',
);
