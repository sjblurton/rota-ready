import { isLocalUrl } from '#src/dev-seed/local-only.js';
import { costOfTokens, costPerDay, dollars } from '#src/dev-tools/draft-cost/draft-cost.js';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';
import { createDb } from '#src/lib/db.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !isLocalUrl(databaseUrl)) {
  scriptLog.error('draft:cost only reads the local database: DATABASE_URL must point at this machine.');
  process.exit(1);
}

const db = createDb(databaseUrl);
const runs = await db.draftRun.findMany({ orderBy: { startedAt: 'asc' } });
await db.$disconnect();

scriptLog.info('Per draft');
for (const run of runs) {
  scriptLog.info(
    `${run.startedAt.toISOString()}  ${run.weekStart.toISOString().slice(0, 10)}  ${run.model}  ${run.outcome ?? 'running'}  ${run.shiftsAdded} added, ${run.shiftsSkipped} skipped  ${dollars(costOfTokens(run))}`,
  );
}
scriptLog.info('\nPer day (UTC)');
for (const { day, drafts, cost } of costPerDay(runs)) {
  scriptLog.info(`${day}  ${drafts} drafts  ${dollars(cost)}`);
}
