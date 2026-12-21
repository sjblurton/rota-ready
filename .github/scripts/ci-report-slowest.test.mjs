import { describe, expect, it } from 'vitest';
import { slowestToShow } from './ci-report-slowest.mjs';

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
