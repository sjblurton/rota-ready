import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CoverageReport } from 'monocart-coverage-reports';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('journey-coverage-report.ts', import.meta.url));

describe('merging the shards into the journey report', () => {
  let root: string;
  let shard: string;
  let merged: string;

  function failTheHtmlReport() {
    const preload = path.join(root, 'fail-html.mjs');
    writeFileSync(
      preload,
      `import fs from 'node:fs';
const exists = fs.existsSync;
fs.existsSync = (path) => {
  if (String(path).endsWith('monocart-coverage-app.js')) throw new Error('disk failure');
  return exists(path);
};
`,
    );
    return preload;
  }

  function merge(nodeArguments: string[] = []) {
    return spawnSync('node', [...nodeArguments, script, merged, shard], { encoding: 'utf8' });
  }

  beforeEach(async () => {
    root = mkdtempSync(path.join(tmpdir(), 'journey-report-'));
    shard = path.join(root, 'shard-raw');
    merged = path.join(root, 'merged');
    const report = new CoverageReport({
      outputDir: path.join(root, 'shard'),
      entryFilter: { '**/assets/*.js': true },
      reports: [['raw']],
    });
    const source = 'function a() {}\na();\n';
    const ranges = [{ startOffset: 0, endOffset: source.length, count: 1 }];
    await report.add([{ url: 'http://localhost/assets/a.js', source, functions: [{ functionName: '', ranges }] }]);
    await report.generate();
    writeFileSync(path.join(root, 'shard', 'raw', 'incomplete.txt'), 'take coverage: took over 2 s\n');
    shard = path.join(root, 'shard', 'raw');
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when the report is written', () => {
    beforeEach(() => {
      merge();
    });

    it('writes the summary next to the incomplete notes', () => {
      expect([
        existsSync(path.join(merged, 'coverage-summary.json')),
        existsSync(path.join(merged, 'incomplete.txt')),
      ]).toEqual([true, true]);
    });
  });

  describe('when the HTML report throws after the summary was written', () => {
    let result: ReturnType<typeof merge>;
    beforeEach(() => {
      result = merge(['--import', failTheHtmlReport()]);
    });

    it('still exits 0', () => {
      expect(result.status).toBe(0);
    });

    it('leaves no summary that could pass for a whole figure', () => {
      expect(existsSync(path.join(merged, 'coverage-summary.json'))).toBe(false);
    });
  });
});
