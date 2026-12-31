import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PICTURE_TYPES, pictureType } from './brief.ts';
import { PICTURE_TYPE } from './report.ts';

type ShownPictureArguments = { file: string; pngOfSvg: (svg: Buffer) => Promise<Buffer> };

export async function shownPicture({ file, pngOfSvg }: ShownPictureArguments) {
  const type = pictureType(file);
  if (type === null) {
    throw new Error(`${file} is not a kind of picture that can be shown.`);
  }
  const contents = await readFile(file);
  if (type === PICTURE_TYPES['.svg']) {
    return { contents: await pngOfSvg(contents), type: PICTURE_TYPES['.png'], extension: `.${PICTURE_TYPE.png}` };
  }
  return { contents, type, extension: path.extname(file) };
}
