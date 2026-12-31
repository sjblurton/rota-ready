import type { Browser, Page } from '@playwright/test';
import { encodeGif, type RgbaFrame } from './gif.ts';

export type Shot = { png: Buffer; at: number };

export type Crop = { x: number; y: number; width: number; height: number };

type RgbaOfArguments = { png: Buffer; crop: Crop | undefined; widest: number | undefined };

async function rgbaOf(converter: Page, { png, crop, widest }: RgbaOfArguments) {
  const decoded = await converter.evaluate(
    async ({ pngBase64, crop, widest }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${pngBase64}`;
      await image.decode();
      const { x, y, width, height } = crop ?? { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, (widest ?? width) / width);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const context = canvas.getContext('2d');
      context?.scale(scale, scale);
      context?.drawImage(image, -x, -y);
      const pixels = context?.getImageData(0, 0, canvas.width, canvas.height).data ?? new Uint8ClampedArray();
      let binary = '';
      for (let start = 0; start < pixels.length; start += 0x80_00) {
        binary += String.fromCodePoint(...pixels.subarray(start, start + 0x80_00));
      }
      return { width: canvas.width, height: canvas.height, base64: btoa(binary) };
    },
    { pngBase64: png.toString('base64'), crop, widest },
  );
  return { width: decoded.width, height: decoded.height, rgba: new Uint8Array(Buffer.from(decoded.base64, 'base64')) };
}

type GifOfArguments = { shots: Shot[]; crop?: Crop | undefined; widest?: number };

export async function gifOf(browser: Browser, { shots, crop, widest }: GifOfArguments) {
  const converter = await browser.newPage();
  const frames: RgbaFrame[] = [];
  for (const [position, { png, at }] of shots.entries()) {
    const next = shots[position + 1];
    if (!next) {
      break;
    }
    frames.push({ ...(await rgbaOf(converter, { png, crop, widest })), delayMs: next.at - at });
  }
  await converter.close();
  return encodeGif(frames);
}
