import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pictureType } from './brief.ts';

type ShownPictureArguments = { file: string; pngOfSvg: (svg: Buffer) => Promise<Buffer> };

export async function shownPicture({ file, pngOfSvg }: ShownPictureArguments) {
  const type = pictureType(file);
  if (type === null) {
    throw new Error(`${file} is not a kind of picture that can be shown.`);
  }
  const contents = await readFile(file);
  if (type === 'image/svg+xml') {
    return { contents: await pngOfSvg(contents), type: 'image/png' as const, extension: '.png' };
  }
  return { contents, type, extension: path.extname(file) };
}
