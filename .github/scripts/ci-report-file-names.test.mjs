import { describe, expect, it } from 'vitest';
import { shortNames } from './ci-report-file-names.mjs';

describe('shortNames', () => {
  describe('when every file name is different', () => {
    it('gives the file name alone', () => {
      const names = shortNames(['apps/web/src/a.tsx', 'apps/api/src/b.ts']);
      expect([...names.values()]).toEqual(['a.tsx', 'b.ts']);
    });
  });

  describe('when two files share a name', () => {
    const names = shortNames(['apps/web/src/a/index.ts', 'apps/web/src/b/index.ts', 'apps/web/src/c.ts']);

    it('adds the folder to each of them', () => {
      expect([names.get('apps/web/src/a/index.ts'), names.get('apps/web/src/b/index.ts')]).toEqual([
        'a/index.ts',
        'b/index.ts',
      ]);
    });

    it('leaves a file with its own name alone', () => {
      expect(names.get('apps/web/src/c.ts')).toBe('c.ts');
    });
  });

  describe('when the folders share a name too', () => {
    it('adds folders until they differ', () => {
      const names = shortNames(['apps/x/src/index.ts', 'apps/y/src/index.ts']);
      expect([...names.values()]).toEqual(['x/src/index.ts', 'y/src/index.ts']);
    });
  });

  describe('when a name holds characters that break a markdown table', () => {
    it('leaves them out', () => {
      const names = shortNames(['apps/web/src/a|b`<img>.ts']);
      expect([...names.values()]).toEqual(['a_b__img_.ts']);
    });
  });
});
