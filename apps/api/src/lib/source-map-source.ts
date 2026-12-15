import type { Logger } from 'pino';

const FETCH_TIMEOUT_MS = 5_000;
const SOURCE_MAP_MAX_BYTES = 30 * 1024 * 1024;

export type SourceMapFetch = { ok: true; body: string } | { ok: false };

export interface SourceMapSource {
  fetchSourceMap(url: URL): Promise<SourceMapFetch>;
}

export function webAppSourceMapSource({ logger }: { logger: Logger }): SourceMapSource {
  return {
    async fetchSourceMap(url) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: 'error' });
        if (!response.ok) return { ok: false };
        const body = await response.text();
        if (body.length > SOURCE_MAP_MAX_BYTES) return { ok: false };
        return { ok: true, body };
      } catch (error) {
        logger.warn({ err: error, url: url.href }, 'Source map fetch failed');
        return { ok: false };
      }
    },
  };
}
