import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'journey-coverage-shards.sh');

describe('journey-coverage-shards', () => {
  let root;
  let result;

  function writeShard({ dir, shard, total }) {
    const shardDirectory = path.join(root, dir);
    mkdirSync(shardDirectory, { recursive: true });
    writeFileSync(path.join(shardDirectory, 'shard.txt'), `${shard} ${total}\n`);
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'journey-shards-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when every shard wrote coverage', () => {
    beforeEach(() => {
      writeShard({ dir: 'journey-coverage-raw-1', shard: 1, total: 2 });
      writeShard({ dir: 'journey-coverage-raw-2', shard: 2, total: 2 });
      result = spawnSync(script, [root], { encoding: 'utf8' });
    });

    it('succeeds', () => {
      expect(result.status).toBe(0);
    });

    it('lists both shard folders', () => {
      expect(result.stdout.trim().split('\n')).toEqual([
        path.join(root, 'journey-coverage-raw-1'),
        path.join(root, 'journey-coverage-raw-2'),
      ]);
    });
  });

  describe('when one shard has no coverage', () => {
    beforeEach(() => {
      writeShard({ dir: 'journey-coverage-raw-2', shard: 2, total: 2 });
      result = spawnSync(script, [root], { encoding: 'utf8' });
    });

    it('fails, so the other shard is not shown as the whole journey', () => {
      expect(result.status).toBe(1);
    });

    it('lists no folder', () => {
      expect(result.stdout).toBe('');
    });

    it('says only one of two shards wrote coverage', () => {
      expect(result.stderr).toContain('Only 1 of 2 journey shards');
    });
  });

  describe('when no shard wrote coverage', () => {
    beforeEach(() => {
      result = spawnSync(script, [root], { encoding: 'utf8' });
    });

    it('fails', () => {
      expect(result.status).toBe(1);
    });
  });
});
