import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { shownPicture } from './shown-picture.ts';

let folder: string;

const pngOfSvg = (svg: Buffer) => Promise.resolve(Buffer.from(`drawn ${svg.toString()}`));

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'shown-picture-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

describe.each([
  { name: 'icon.svg', sent: { contents: 'drawn <svg/>', type: 'image/png', extension: '.png' } },
  { name: 'rota.webp', sent: { contents: '<svg/>', type: 'image/webp', extension: '.webp' } },
])('when the reviewer is shown $name', ({ name, sent }) => {
  let shown: { contents: string; type: string; extension: string };

  beforeEach(async () => {
    const file = path.join(folder, name);
    writeFileSync(file, '<svg/>');
    const picture = await shownPicture({ file, pngOfSvg });
    shown = { ...picture, contents: picture.contents.toString() };
  });

  it(`is sent as ${sent.type}`, () => {
    expect(shown).toMatchObject({ contents: sent.contents, type: sent.type });
  });

  it(`is saved with ${sent.extension}`, () => {
    expect(shown.extension).toBe(sent.extension);
  });
});
