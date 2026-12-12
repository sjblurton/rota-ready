import { inject } from 'vitest';

export function workerDatabaseUrl() {
  const workerDatabaseUrls = inject('workerDatabaseUrls');
  const url = workerDatabaseUrls[Number(process.env.VITEST_POOL_ID) - 1];
  if (!url) {
    throw new Error(
      `No test database for Vitest worker ${String(process.env.VITEST_POOL_ID)} of ${workerDatabaseUrls.length}`,
    );
  }
  return url;
}
