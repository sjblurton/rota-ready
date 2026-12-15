import { originalPositionFor, TraceMap } from '@jridgewell/trace-mapping';
import { ERROR_STACK_MAX_LENGTH } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { SourceMapSource } from '#src/lib/source-map-source.js';

const FRAME_LOCATION = /(https?:\/\/[^\s()]+?):(\d+):(\d+)/;
const MAPS_KEPT = 8;
const MISSING_MAP_RETRY_MS = 5 * 60 * 1000;
const LEADING_PARENT_SEGMENTS = /^(\.\.\/)+/;

export interface MappedStack {
  stack: string;
  mapped: boolean;
}

export type MapBrowserStack = (stack: string) => Promise<MappedStack>;

export function createBrowserStackMapper({
  webUrl,
  source,
  clock,
}: {
  webUrl: string;
  source: SourceMapSource;
  clock: Clock;
}): MapBrowserStack {
  const webOrigin = new URL(webUrl).origin;
  const maps = new Map<string, TraceMap>();
  const missingSince = new Map<string, number>();

  function ownScriptUrl(location: string) {
    const url = new URL(location);
    if (url.origin !== webOrigin || !url.pathname.endsWith('.js')) return null;
    return new URL(url.pathname, webOrigin);
  }

  async function mapFor(scriptUrl: URL) {
    const mapUrl = new URL(`${scriptUrl.pathname}.map`, webOrigin);
    const key = mapUrl.href;
    const cached = maps.get(key);
    if (cached) return cached;
    const failedAt = missingSince.get(key);
    if (failedAt !== undefined && clock.now().getTime() - failedAt < MISSING_MAP_RETRY_MS) return null;
    const map = await loadMap(mapUrl);
    if (!map) {
      missingSince.set(key, clock.now().getTime());
      return null;
    }
    missingSince.delete(key);
    maps.set(key, map);
    if (maps.size > MAPS_KEPT) maps.delete(maps.keys().next().value ?? key);
    return map;
  }

  async function loadMap(mapUrl: URL) {
    const fetched = await source.fetchSourceMap(mapUrl);
    if (!fetched.ok) return null;
    try {
      return new TraceMap(fetched.body);
    } catch {
      return null;
    }
  }

  async function mapLine(line: string) {
    const frame = FRAME_LOCATION.exec(line);
    const location = frame?.[0];
    const scriptUrl = frame?.[1] && ownScriptUrl(frame[1]);
    if (!frame || !location || !scriptUrl) return null;
    const map = await mapFor(scriptUrl);
    if (!map) return null;
    const original = originalPositionFor(map, { line: Number(frame[2]), column: Number(frame[3]) - 1 });
    if (original.source === null) return null;
    const file = original.source.replace(LEADING_PARENT_SEGMENTS, '');
    return line.replace(location, `${file}:${original.line}:${original.column + 1}`);
  }

  return async (stack) => {
    const lines = stack.split('\n');
    let mapped = false;
    const readable: string[] = [];
    for (const line of lines) {
      const mappedLine = await mapLine(line);
      if (mappedLine !== null) mapped = true;
      readable.push(mappedLine ?? line);
    }
    return { stack: readable.join('\n').slice(0, ERROR_STACK_MAX_LENGTH), mapped };
  };
}
