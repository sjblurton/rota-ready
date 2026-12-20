import { originalPositionFor, TraceMap } from '@jridgewell/trace-mapping';
import { ERROR_STACK_MAX_LENGTH } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { SourceMapSource } from '#src/lib/source-map-source.js';

const FRAME_LOCATION = /(https?:\/\/[^\s()]+?):(\d+):(\d+)/;
const MAPS_KEPT = 8;
const MAPS_LOADED_PER_STACK = 5;
const MISSING_MAPS_REMEMBERED = 200;
const MISSING_MAP_RETRY_MS = 5 * 60 * 1000;
const LEADING_PARENT_SEGMENTS = /^(\.\.\/)+/;

interface MappedStack {
  stack: string;
  mapped: boolean;
}

export type MapBrowserStack = (stack: string) => Promise<MappedStack>;

interface Frame {
  location: string;
  mapUrl: URL;
  line: number;
  column: number;
}

type CreateBrowserStackMapperArguments = {
  webUrl: string;
  source: SourceMapSource;
  clock: Clock;
};

export function createBrowserStackMapper({
  webUrl,
  source,
  clock,
}: CreateBrowserStackMapperArguments): MapBrowserStack {
  const webOrigin = new URL(webUrl).origin;
  const maps = new Map<string, Promise<TraceMap | null>>();
  const missingSince = new Map<string, number>();

  function frameOf(line: string): Frame | null {
    const found = FRAME_LOCATION.exec(line);
    const [location, scriptHref, lineNumber, columnNumber] = found ?? [];
    if (!location || !scriptHref || !lineNumber || !columnNumber) {
      return null;
    }
    const script = new URL(scriptHref);
    if (script.origin !== webOrigin || !script.pathname.endsWith('.js')) {
      return null;
    }
    return {
      location,
      mapUrl: new URL(`${script.pathname}.map`, webOrigin),
      line: Number(lineNumber),
      column: Number(columnNumber) - 1,
    };
  }

  function rememberMissing(key: string) {
    missingSince.delete(key);
    missingSince.set(key, clock.now().getTime());
    if (missingSince.size <= MISSING_MAPS_REMEMBERED) {
      return;
    }
    const oldest = missingSince.keys().next();
    if (!oldest.done) {
      missingSince.delete(oldest.value);
    }
  }

  function isRecentlyMissing(key: string) {
    const failedAt = missingSince.get(key);
    return failedAt !== undefined && clock.now().getTime() - failedAt < MISSING_MAP_RETRY_MS;
  }

  async function loadMap(mapUrl: URL) {
    const fetched = await source.fetchSourceMap(mapUrl);
    if (!fetched.ok) {
      return null;
    }
    try {
      return new TraceMap(fetched.body);
    } catch {
      return null;
    }
  }

  function mapFor(mapUrl: URL) {
    const key = mapUrl.href;
    const cached = maps.get(key);
    if (cached) {
      return cached;
    }
    if (isRecentlyMissing(key)) {
      return Promise.resolve(null);
    }
    const pending = loadMap(mapUrl).then((map) => {
      if (!map) {
        maps.delete(key);
        rememberMissing(key);
      }
      return map;
    });
    maps.set(key, pending);
    if (maps.size > MAPS_KEPT) {
      const oldest = maps.keys().next();
      if (!oldest.done) {
        maps.delete(oldest.value);
      }
    }
    return pending;
  }

  function readable(line: string, frame: Frame, map: TraceMap) {
    const original = originalPositionFor(map, { line: frame.line, column: frame.column });
    if (original.source === null) {
      return null;
    }
    const file = original.source.replace(LEADING_PARENT_SEGMENTS, '');
    return line.replace(frame.location, () => `${file}:${original.line}:${original.column + 1}`);
  }

  return async (stack) => {
    const lines = stack.split('\n');
    const frames = lines.map(frameOf);
    const mapUrls = [...new Set(frames.flatMap((frame) => (frame ? [frame.mapUrl.href] : [])))].slice(
      0,
      MAPS_LOADED_PER_STACK,
    );
    const loaded = new Map<string, TraceMap | null>();
    await Promise.all(
      mapUrls.map(async (href) => {
        loaded.set(href, await mapFor(new URL(href)));
      }),
    );
    let isMapped = false;
    const result = lines.map((line, index) => {
      const frame = frames[index];
      const map = frame && loaded.get(frame.mapUrl.href);
      const mappedLine = frame && map ? readable(line, frame, map) : null;
      if (mappedLine !== null) {
        isMapped = true;
      }
      return mappedLine ?? line;
    });
    return { stack: result.join('\n').slice(0, ERROR_STACK_MAX_LENGTH), mapped: isMapped };
  };
}
