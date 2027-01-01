import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'base-web-new-error-codes.mjs');
const baseMessages = "const messageKeys = {\n  not_found: 'errors.notFound',\n} as const;\n";

function codesSource(codes) {
  const lines = codes.map((code) => `  '${code}',\n`).join('');
  return `export const apiErrorCodeSchema = z.enum([\n${lines}]);\n`;
}

describe('base-web-new-error-codes', () => {
  let folder;
  let messages;

  function run({ base, pr }) {
    const files = ['base.ts', 'pr.ts', 'messages.ts'].map((name) => path.join(folder, name));
    writeFileSync(files[0], base);
    writeFileSync(files[1], pr);
    writeFileSync(files[2], baseMessages);
    spawnSync('node', [script, ...files]);
    messages = readFileSync(files[2], 'utf8');
  }

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'base-web-new-error-codes-'));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true });
  });

  describe('when the PR adds an error code', () => {
    beforeEach(() => {
      run({ base: codesSource(['not_found']), pr: codesSource(['not_found', 'out_of_date']) });
    });

    it('gives the base web app the generic message for it', () => {
      expect(messages).toBe(
        "const messageKeys = {\n  out_of_date: 'errors.generic',\n  not_found: 'errors.notFound',\n} as const;\n",
      );
    });
  });

  describe('when the PR removes an error code', () => {
    beforeEach(() => {
      run({ base: codesSource(['not_found']), pr: codesSource([]) });
    });

    it('changes nothing, so the typecheck still fails', () => {
      expect(messages).toBe(baseMessages);
    });
  });

  describe('when the base codes cannot be read', () => {
    beforeEach(() => {
      run({ base: '', pr: codesSource(['out_of_date']) });
    });

    it('changes nothing', () => {
      expect(messages).toBe(baseMessages);
    });
  });
});
