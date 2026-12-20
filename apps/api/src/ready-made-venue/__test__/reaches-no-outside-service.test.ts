import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../..', import.meta.url));
const ENTRY = path.join(SRC, 'ready-made-venue/build-ready-made-venue.ts');
const OUTSIDE_SERVICES = [
  { name: 'email', pattern: /email-sender|resend|nodemailer/i },
  { name: 'Claude', pattern: /answer-model|ai-features|@anthropic-ai/i },
  { name: 'logins', pattern: /@supabase|lib\/auth/i },
];

function importedFilesAndPackages(file: string) {
  const imports = [...readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(type\s+)?[^;]*?from\s+'([^']+)'/gms)];
  return imports.filter((match) => !match[1]).map((match) => match[2] ?? '');
}

function resolved(importer: string, source: string) {
  if (source.startsWith('#src/')) {
    return path.join(SRC, source.slice('#src/'.length).replace(/\.js$/, '.ts'));
  }
  if (source.startsWith('./')) {
    return path.resolve(path.dirname(importer), source.replace(/\.js$/, '.ts'));
  }
  return null;
}

function everythingTheEntryRunsOn() {
  const seen = new Set<string>();
  const sources: string[] = [];
  const queue = [ENTRY];
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (seen.has(file)) {
      continue;
    }
    seen.add(file);
    for (const source of importedFilesAndPackages(file)) {
      sources.push(source);
      const next = resolved(file, source);
      if (next && existsSync(next)) {
        queue.push(next);
      }
    }
  }
  return { files: seen, sources };
}

describe('what building the ready-made Venue can reach', () => {
  let reached: ReturnType<typeof everythingTheEntryRunsOn>;

  beforeEach(() => {
    reached = everythingTheEntryRunsOn();
  });

  it('follows the imports of the services it calls', () => {
    expect(reached.files.size).toBeGreaterThan(50);
  });

  describe.each(OUTSIDE_SERVICES)('when looking for $name', ({ pattern }) => {
    it('finds no runtime import of it', () => {
      expect(reached.sources.filter((source) => pattern.test(source))).toEqual([]);
    });
  });
});
