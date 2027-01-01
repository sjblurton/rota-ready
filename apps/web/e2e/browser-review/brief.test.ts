import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { briefMessage, codeIn, pictureType, readBrief } from './brief.ts';

describe.each([
  ['a file name', 'the dialog in archive-person.tsx'],
  ['a folder of code', 'the screen under src/features'],
  ['a component name', 'the PersonSheet screen'],
  ['a function name', 'press archivePerson'],
  ['a markup tag', 'the <Button> at the top'],
])('when a sentence holds %s', (_what, sentence) => {
  let found: string | null;

  beforeEach(() => {
    found = codeIn(sentence);
  });

  it('is read as code', () => {
    expect(found).not.toBeNull();
  });
});

describe.each([
  'Sign in as dev@seeded.com on an iPhone, then send it with WhatsApp.',
  'Click **Publish**, once the Week looks right.',
  "A person's own page, e.g. from the Staff list, 09:00–17:00 (£12.50).",
])('when a sentence is what a person would say: %s', (sentence) => {
  let found: string | null;

  beforeEach(() => {
    found = codeIn(sentence);
  });

  it('is not read as code', () => {
    expect(found).toBeNull();
  });
});

describe('when a brief is read', () => {
  let folder: string;

  function briefOf(contents: object) {
    const file = path.join(folder, 'brief.json');
    writeFileSync(file, JSON.stringify({ look: 'quick look', ...contents }));
    return file;
  }

  beforeEach(() => {
    const systemTemporaryDirectory = tmpdir();
    folder = mkdtempSync(path.join(systemTemporaryDirectory, 'brief-'));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  describe('when it names a file in what the person wants', () => {
    let file: string;

    beforeEach(() => {
      file = briefOf({ screens: [{ screen: 'Staff', wants: 'try staff-list.tsx' }] });
    });

    it('is refused', () => {
      expect(() => readBrief(file)).toThrow('is a file name or code');
    });
  });

  describe('when it has criteria', () => {
    let file: string;

    beforeEach(() => {
      file = briefOf({ screens: [], criteria: ['An Owner can archive somebody.'] });
    });

    it('is refused with the reason', () => {
      expect(() => readBrief(file)).toThrow('code-review checks them before this review');
    });
  });

  describe('when it does not say how far the review looks', () => {
    let file: string;

    beforeEach(() => {
      file = briefOf({ screens: [], look: undefined });
    });

    it('is refused', () => {
      expect(() => readBrief(file)).toThrow('look');
    });
  });

  describe('when it is a full test with no screen', () => {
    let file: string;

    beforeEach(() => {
      file = briefOf({ look: 'full test' });
    });

    it('is refused', () => {
      expect(() => readBrief(file)).toThrow('A full test needs a screen');
    });
  });

  describe('when it is a full test', () => {
    let message: string;

    beforeEach(() => {
      const file = briefOf({ look: 'full test', screens: [{ screen: 'The Staff list', wants: 'remove somebody' }] });
      message = briefMessage(readBrief(file));
    });

    it('says so', () => {
      expect(message).toContain('This is a full test');
    });
  });

  describe('when a picture is of a kind that cannot be shown', () => {
    let file: string;

    beforeEach(() => {
      file = briefOf({ pictures: [{ file: 'logo.bmp', step: 'Click Publish.' }] });
    });

    it('is refused', () => {
      expect(() => readBrief(file)).toThrow('A picture must be one of');
    });
  });

  describe('when it has a field for the diff', () => {
    let file: string;

    beforeEach(() => {
      file = briefOf({ screens: [], diff: 'Archive moved' });
    });

    it('is refused', () => {
      expect(() => readBrief(file)).toThrow('diff');
    });
  });

  describe('when a picture it names is not there', () => {
    let file: string;

    beforeEach(() => {
      file = briefOf({ pictures: [{ file: 'gone.png', step: 'Click Publish.' }] });
    });

    it('is refused', () => {
      expect(() => readBrief(file)).toThrow('There is no picture file');
    });
  });

  describe('when a step runs over two lines', () => {
    let step: string | undefined;

    beforeEach(() => {
      writeFileSync(path.join(folder, 'step.png'), 'a');
      const file = briefOf({ pictures: [{ file: 'step.png', step: '1. Open Staff.\n2. Click Add.' }] });
      step = readBrief(file).pictures[0]?.step;
    });

    it('is read as one line', () => {
      expect(step).toBe('1. Open Staff. 2. Click Add.');
    });
  });

  describe('when it lists a screen and two pictures', () => {
    let message: string;

    beforeEach(() => {
      writeFileSync(path.join(folder, 'step.png'), 'a');
      const file = briefOf({
        screens: [{ screen: 'The Staff list', wants: 'add somebody' }],
        pictures: [
          { file: 'step.png', step: 'Click Publish.' },
          { file: 'step.png', step: 'Click Add.' },
        ],
      });
      message = briefMessage(readBrief(file));
    });

    it('tells the reviewer the sign-in', () => {
      expect(message).toContain('Sign in with the email dev@seeded.com and the password seeded.');
    });

    it('lists the screen with what the person wants there', () => {
      expect(message).toContain('Screens to look at:\n1. The Staff list. You want to: add somebody\n');
    });

    it('keeps the files of the pictures from the reviewer', () => {
      expect(message).not.toContain('step.png');
    });
  });
});

describe.each([
  [0, 'There are no pictures to check.'],
  [1, 'There is 1 picture to check, numbered 1.'],
  [2, 'There are 2 pictures to check, numbered 1 to 2. Check every one.'],
  [17, 'There are 17 pictures to check, numbered 1 to 17. Check every one.'],
])('when a brief has this many pictures: %d', (count, sentence) => {
  let message: string;

  beforeEach(() => {
    const pictures = Array.from({ length: count }, () => ({ file: 'step.png', step: 'Click Publish.' }));
    message = briefMessage({ title: 'Help pages', screens: [], pictures, look: 'quick look' });
  });

  it('says which pictures to check', () => {
    expect(message).toContain(sentence);
  });
});

describe.each([
  ['ring.PNG', 'image/png'],
  ['rota.webp', 'image/webp'],
  ['draft.gif', 'image/gif'],
  ['photo.jpeg', 'image/jpeg'],
  ['logo.svg', 'image/svg+xml'],
  ['logo.bmp', null],
])('when a picture is called %s', (file, type) => {
  let sentAs: string | null;

  beforeEach(() => {
    sentAs = pictureType(file);
  });

  it(`is sent as ${type ?? 'nothing'}`, () => {
    expect(sentAs).toBe(type);
  });
});
