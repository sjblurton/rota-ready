import { describe, expect, it } from 'vitest';
import { apiTestFilesToShow, slowestToShow } from './ci-report-slowest.mjs';

const file = (name, doesFailCi = false) => ({ file: name, seconds: 1, doesFailCi });

describe('slowestToShow', () => {
  describe('when no file fails CI', () => {
    it('keeps the three slowest, which come first', () => {
      const files = ['a', 'b', 'c', 'd', 'e'].map((name) => file(name));
      expect(slowestToShow({ files }).map((shown) => shown.file)).toEqual(['a', 'b', 'c']);
    });
  });

  describe('when a file outside the three slowest fails CI', () => {
    it('names it as well', () => {
      const files = [file('a'), file('b'), file('c'), file('d'), file('e', true)];
      expect(slowestToShow({ files }).map((shown) => shown.file)).toEqual(['a', 'b', 'c', 'e']);
    });
  });

  describe('when a file in the three slowest fails CI', () => {
    it('names it once', () => {
      const files = [file('a', true), file('b'), file('c'), file('d')];
      expect(slowestToShow({ files }).map((shown) => shown.file)).toEqual(['a', 'b', 'c']);
    });
  });
});

const timed = (name, seconds, doesFailCi = false) => ({ file: name, seconds, doesFailCi });
const names = (files) => apiTestFilesToShow({ files }).map((shown) => shown.file);

describe('apiTestFilesToShow', () => {
  describe('when the slowest files are in the web app and the packages', () => {
    it('shows the three slowest API files only', () => {
      const files = [
        timed('apps/web/a.test.ts', 9),
        timed('packages/shared/b.test.ts', 8),
        timed('apps/api/c.test.ts', 7),
        timed('apps/api/d.test.ts', 6),
        timed('apps/api/e.test.ts', 5),
        timed('apps/api/f.test.ts', 4),
      ];
      expect(names(files)).toEqual(['apps/api/c.test.ts', 'apps/api/d.test.ts', 'apps/api/e.test.ts']);
    });
  });

  describe('when a web or package file fails CI', () => {
    it('names it among the API files, slowest first', () => {
      const files = [
        timed('apps/api/c.test.ts', 7),
        timed('packages/shared/b.test.ts', 30, true),
        timed('apps/api/d.test.ts', 6),
      ];
      expect(names(files)).toEqual(['packages/shared/b.test.ts', 'apps/api/c.test.ts', 'apps/api/d.test.ts']);
    });
  });
});
