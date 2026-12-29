// Runs Draft with AI on the seeded restaurant with an unfair history and prints how fairly it shared the work.
// Run by hand with `pnpm dev:draft-fairness`, against a database it creates on the local Postgres and drops after.
// Flags: --runs <n>, --week ordinary|bank-holiday, --scripted (no Claude call, no cost), --save <folder>.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { formatLocalDate } from '@rota-ready/shared';
import { isLocalUrl } from '#src/dev-seed/local-only.js';
import { draftThroughTheRoute, scriptedAnswerModel } from '#src/dev-tools/draft-fairness/draft-route.js';
import {
  buildFairnessVenue,
  FAIRNESS_OWNER,
  FAIRNESS_WEEKS,
  todayBefore,
  type FairnessWeek,
} from '#src/dev-tools/draft-fairness/fairness-venue.js';
import { measureDraft } from '#src/dev-tools/draft-fairness/measure-draft.js';
import { draftReport, summaryReport, type DraftResult } from '#src/dev-tools/draft-fairness/report.js';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';
import { aiFeaturesFrom } from '#src/lib/ai-features.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import { createDb } from '#src/lib/db.js';
import { databaseUrlOnServer, migrateFreshDatabase, withClient } from '#test/fresh-database.js';

const USAGE =
  'Usage: pnpm dev:draft-fairness [--runs <n>] [--week ordinary|bank-holiday] [--scripted] [--save <folder>]';
const REPOSITORY = path.resolve(import.meta.dirname, '../../..');

function stop(message: string): never {
  scriptLog.error(message);
  process.exit(1);
}

const { values } = parseArgs({
  options: {
    runs: { type: 'string', default: '1' },
    week: { type: 'string' },
    scripted: { type: 'boolean', default: false },
    save: { type: 'string' },
  },
});

const runs = Number(values.runs);
const isFairnessWeek = (week: string): week is FairnessWeek => Object.hasOwn(FAIRNESS_WEEKS, week);
const weeks = Object.keys(FAIRNESS_WEEKS)
  .filter(isFairnessWeek)
  .filter((week) => values.week === undefined || values.week === week);
if (!Number.isSafeInteger(runs) || runs < 1 || weeks.length === 0) {
  stop(USAGE);
}

const serverUrl = process.env.DATABASE_URL;
if (!serverUrl || !isLocalUrl(serverUrl)) {
  stop('draft-fairness only runs against the local Postgres: DATABASE_URL must point at this machine.');
}
const answerModel: AnswerModel | null = values.scripted ? scriptedAnswerModel : aiFeaturesFrom(process.env).answerModel;
if (!answerModel) {
  stop('ANTHROPIC_API_KEY is not set. Use --scripted for a free run.');
}

const git = (...gitArguments: string[]) =>
  execFileSync('git', gitArguments, { cwd: REPOSITORY, encoding: 'utf8' }).trim();
const commit = `${git('rev-parse', '--short', 'HEAD')}${git('status', '--porcelain') ? ' with uncommitted changes' : ''}`;

const prefix = `rota_ready_fairness_${randomBytes(4).toString('hex')}`;
const created = new Set<string>();
const adminUrl = databaseUrlOnServer({ serverUrl, database: 'postgres' });

type CreateDatabaseArguments = { database: string; template?: string };

async function createDatabase({ database, template }: CreateDatabaseArguments) {
  created.add(database);
  await withClient(adminUrl, (admin) =>
    admin.query(
      `CREATE DATABASE ${admin.escapeIdentifier(database)}${template ? ` TEMPLATE ${admin.escapeIdentifier(template)}` : ''}`,
    ),
  );
  return databaseUrlOnServer({ serverUrl: adminUrl, database });
}

async function dropCreatedDatabases() {
  await withClient(adminUrl, async (admin) => {
    for (const database of created) {
      await admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(database)} WITH (FORCE)`);
    }
  });
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void dropCreatedDatabases().finally(() => process.exit(1));
  });
}

const staffLinkKey = randomBytes(32);

type DraftOnceArguments = {
  run: number;
  template: string;
  venueId: string;
  departmentId: string;
  weekStart: string;
};

async function draftOnce({ run, template, ...where }: DraftOnceArguments): Promise<DraftResult> {
  const db = createDb(await createDatabase({ database: `${template}_${String(run)}`, template }));
  const drafting = async () => {
    const drafted = await draftThroughTheRoute({
      ...where,
      db,
      answerModel: answerModel ?? scriptedAnswerModel,
      now: todayBefore(where.weekStart),
      owner: FAIRNESS_OWNER,
      staffLinkKey,
    });
    return { run, ...drafted, ...(await measureDraft(db, where)) };
  };
  return drafting().finally(() => db.$disconnect());
}

async function draftWeekRepeatedly(week: FairnessWeek) {
  const { title, weekStart } = FAIRNESS_WEEKS[week];
  const template = `${prefix}_${week.replace('-', '_')}`;
  const templateUrl = await createDatabase({ database: template });
  await migrateFreshDatabase(templateUrl);
  const seedDb = createDb(templateUrl);
  const venue = await buildFairnessVenue({ db: seedDb, staffLinkKey, weekStart }).finally(() => seedDb.$disconnect());

  const heading = [
    `## ${title}: ${formatLocalDate(weekStart, { withYear: true })}`,
    '',
    `Model: ${answerModel?.draftModel ?? ''}. Commit: ${commit}.`,
  ].join('\n');
  scriptLog.info(heading);
  const results: DraftResult[] = [];
  const sections = [heading];
  for (let run = 1; run <= runs; run += 1) {
    const result = await draftOnce({ run, template, weekStart, ...venue });
    results.push(result);
    sections.push(draftReport(result));
    scriptLog.info(`\n${draftReport(result)}`);
    await save(week, [...sections, summaryReport(results)]);
  }
  scriptLog.info(`\n${summaryReport(results)}`);
}

async function save(week: FairnessWeek, sections: string[]) {
  if (!values.save) {
    return;
  }
  const folder = path.resolve(REPOSITORY, values.save);
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, `${week}.md`), `${sections.join('\n\n')}\n`);
}

async function draftEveryWeek() {
  for (const week of weeks) {
    await draftWeekRepeatedly(week);
  }
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'The run failed.';
}

const failure = await draftEveryWeek()
  .then(() => null)
  .catch(messageOf);
await dropCreatedDatabases();
if (failure) {
  stop(failure);
}
process.exit(0);
