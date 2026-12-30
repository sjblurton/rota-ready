import type { Browser, Page } from '@playwright/test';
import { encodeGif, type RgbaFrame } from './gif';

export type Shot = { png: Buffer; at: number };

export type Crop = { x: number; y: number; width: number; height: number };

type RgbaOfArguments = { png: Buffer; crop: Crop | undefined };

async function rgbaOf(converter: Page, { png, crop }: RgbaOfArguments) {
  const decoded = await converter.evaluate(
    async ({ pngBase64, crop }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${pngBase64}`;
      await image.decode();
      const { x, y, width, height } = crop ?? { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      context?.drawImage(image, -x, -y);
      const pixels = context?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray();
      let binary = '';
      for (let start = 0; start < pixels.length; start += 0x80_00) {
        binary += String.fromCodePoint(...pixels.subarray(start, start + 0x80_00));
      }
      return { width, height, base64: btoa(binary) };
    },
    { pngBase64: png.toString('base64'), crop },
  );
  return { width: decoded.width, height: decoded.height, rgba: new Uint8Array(Buffer.from(decoded.base64, 'base64')) };
}

type GifOfArguments = { shots: Shot[]; crop?: Crop | undefined };

export async function gifOf(browser: Browser, { shots, crop }: GifOfArguments) {
  const converter = await browser.newPage();
  const frames: RgbaFrame[] = [];
  for (const [position, { png, at }] of shots.entries()) {
    const next = shots[position + 1];
    if (!next) {
      break;
    }
    frames.push({ ...(await rgbaOf(converter, { png, crop })), delayMs: next.at - at });
  }
  await converter.close();
  return encodeGif(frames);
}
