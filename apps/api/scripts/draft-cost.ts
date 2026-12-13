import { isLocalUrl } from '#src/dev-seed/local-only.js';
import { costOfTokens, costPerDay, dollars } from '#src/dev-tools/draft-cost/draft-cost.js';
import { createDb } from '#src/lib/db.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !isLocalUrl(databaseUrl)) {
  console.error('draft:cost only reads the local database: DATABASE_URL must point at this machine.');
  process.exit(1);
}

const db = createDb(databaseUrl);
const runs = await db.draftRun.findMany({ orderBy: { startedAt: 'asc' } });
await db.$disconnect();

console.log('Per draft');
for (const run of runs) {
  console.log(
    `${run.startedAt.toISOString()}  ${run.weekStart.toISOString().slice(0, 10)}  ${run.model}  ${run.outcome ?? 'running'}  ${run.shiftsAdded} added, ${run.shiftsSkipped} skipped  ${dollars(costOfTokens(run))}`,
  );
}
console.log('\nPer day (UTC)');
for (const { day, drafts, cost } of costPerDay(runs)) {
  console.log(`${day}  ${drafts} drafts  ${dollars(cost)}`);
}
