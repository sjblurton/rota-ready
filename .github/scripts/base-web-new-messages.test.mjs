import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'base-web-new-messages.mjs');

function validationSource(entries) {
  return `export const validationMessage = {\n${entries.join('\n')}\n} as const;\n`;
}

describe('base-web-new-messages', () => {
  let folder;
  let locale;

  function run({ base, pr }) {
    const files = ['base.ts', 'pr.ts', 'en.json'].map((name) => path.join(folder, name));
    writeFileSync(files[0], base);
    writeFileSync(files[1], pr);
    writeFileSync(files[2], JSON.stringify({ validation: { required: 'Enter a value' } }));
    spawnSync('node', [script, ...files]);
    locale = JSON.parse(readFileSync(files[2], 'utf8'));
  }

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'base-web-new-messages-'));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true });
  });

  describe('when the PR adds a validation message', () => {
    beforeEach(() => {
      run({
        base: validationSource(["  required: 'validation.required',"]),
        pr: validationSource(["  required: 'validation.required',", "  nameTaken:\n    'validation.nameTaken',"]),
      });
    });

    it('gives the base web app a text for it and keeps the others', () => {
      expect(locale.validation).toEqual({ required: 'Enter a value', nameTaken: 'nameTaken' });
    });
  });

  describe('when the PR changes the key of a message the base already has', () => {
    beforeEach(() => {
      run({
        base: validationSource(["  required: 'validation.required',"]),
        pr: validationSource(["  required: 'validation.needed',"]),
      });
    });

    it('adds no text, so the typecheck still fails', () => {
      expect(locale.validation).toEqual({ required: 'Enter a value' });
    });
  });

  describe('when the base messages cannot be read', () => {
    beforeEach(() => {
      run({ base: '', pr: validationSource(["  nameTaken: 'validation.nameTaken',"]) });
    });

    it('adds no text', () => {
      expect(locale.validation).toEqual({ required: 'Enter a value' });
    });
  });
});
