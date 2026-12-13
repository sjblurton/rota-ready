import type { HealthResponse } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { pingDatabase } from './check-health-data.js';

const DB_HEALTH_TIMEOUT_MS = 1_000;

function checkDb(db: Db): Promise<'ok' | 'down'> {
  const timeout = new Promise<'down'>((resolve) => setTimeout(() => resolve('down'), DB_HEALTH_TIMEOUT_MS).unref());
  const query = pingDatabase(db).then(
    () => 'ok' as const,
    () => 'down' as const,
  );
  return Promise.race([query, timeout]);
}

export function createCheckHealthService({ db }: { db: Db }) {
  return async function checkHealth(): Promise<HealthResponse> {
    return { api: 'ok', db: await checkDb(db) };
  };
}

export type CheckHealthService = ReturnType<typeof createCheckHealthService>;
