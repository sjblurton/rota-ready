const TRANSPARENT = 0;
const CLEAR_CODE = 256;
const END_CODE = 257;
const MAX_CODE_COUNT = 4096;
const COLOUR_BITS = 4;

export interface RgbaFrame {
  width: number;
  height: number;
  rgba: Uint8Array;
  delayMs: number;
}

function bucketOf(rgba: Uint8Array, offset: number) {
  const shift = 8 - COLOUR_BITS;
  const red = (rgba[offset] ?? 0) >> shift;
  const green = (rgba[offset + 1] ?? 0) >> shift;
  const blue = (rgba[offset + 2] ?? 0) >> shift;
  return (red << (2 * COLOUR_BITS)) | (green << COLOUR_BITS) | blue;
}

function bucketCentre(bucket: number) {
  const shift = 8 - COLOUR_BITS;
  const mask = (1 << COLOUR_BITS) - 1;
  const centre = (channel: number) => (channel << shift) | (1 << (shift - 1));
  return [centre((bucket >> (2 * COLOUR_BITS)) & mask), centre((bucket >> COLOUR_BITS) & mask), centre(bucket & mask)];
}

function paletteOf(frames: RgbaFrame[]) {
  const counts = new Map<number, number>();
  for (const { rgba } of frames) {
    for (let offset = 0; offset < rgba.length; offset += 4) {
      const bucket = bucketOf(rgba, offset);
      counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
    }
  }
  return [...counts]
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, 255)
    .map(([bucket]) => bucketCentre(bucket));
}

function nearestIndexOf(palette: number[][], bucket: number) {
  const [red = 0, green = 0, blue = 0] = bucketCentre(bucket);
  let best = 0;
  let bestDistance = Infinity;
  for (const [index, [r = 0, g = 0, b = 0]] of palette.entries()) {
    const distance = (r - red) ** 2 + (g - green) ** 2 + (b - blue) ** 2;
    if (distance >= bestDistance) {
      continue;
    }
    best = index + 1;
    bestDistance = distance;
  }
  return best;
}

function indexedPixels(frame: RgbaFrame, palette: number[][], indexByBucket: Map<number, number>) {
  const pixels = new Uint8Array(frame.width * frame.height);
  for (let pixel = 0; pixel < pixels.length; pixel++) {
    const bucket = bucketOf(frame.rgba, pixel * 4);
    let index = indexByBucket.get(bucket);
    if (index === undefined) {
      index = nearestIndexOf(palette, bucket);
      indexByBucket.set(bucket, index);
    }
    pixels[pixel] = index;
  }
  return pixels;
}

function lzwEncode(pixels: Uint8Array) {
  const bytes: number[] = [];
  let buffer = 0;
  let bufferedBits = 0;
  let codeSize = 9;
  let nextCode = END_CODE + 1;
  let dictionary = new Map<number, number>();

  function emit(code: number) {
    buffer |= code << bufferedBits;
    bufferedBits += codeSize;
    while (bufferedBits >= 8) {
      bytes.push(buffer & 0xff);
      buffer >>= 8;
      bufferedBits -= 8;
    }
  }

  emit(CLEAR_CODE);
  let current = pixels[0] ?? 0;
  for (let position = 1; position < pixels.length; position++) {
    const next = pixels[position] ?? 0;
    const key = (current << 8) | next;
    const known = dictionary.get(key);
    if (known !== undefined) {
      current = known;
      continue;
    }
    emit(current);
    if (nextCode === MAX_CODE_COUNT) {
      emit(CLEAR_CODE);
      dictionary = new Map();
      nextCode = END_CODE + 1;
      codeSize = 9;
    } else {
      if (nextCode >= 1 << codeSize) {
        codeSize++;
      }
      dictionary.set(key, nextCode++);
    }
    current = next;
  }
  emit(current);
  emit(END_CODE);
  if (bufferedBits > 0) {
    bytes.push(buffer & 0xff);
  }
  return bytes;
}

function subBlocks(bytes: number[]) {
  const blocks: Buffer[] = [];
  for (let start = 0; start < bytes.length; start += 255) {
    const block = bytes.slice(start, start + 255);
    blocks.push(Buffer.from([block.length, ...block]));
  }
  blocks.push(Buffer.from([0]));
  return Buffer.concat(blocks);
}

function littleEndian(value: number) {
  return [value & 0xff, (value >> 8) & 0xff];
}

export function encodeGif(frames: RgbaFrame[]) {
  const [first] = frames;
  if (!first) {
    throw new Error('A GIF needs at least one frame');
  }
  const { width, height } = first;
  const palette = paletteOf(frames);
  const indexByBucket = new Map<number, number>();
  const colourTable = [0, 0, 0, ...palette.flat()];
  while (colourTable.length < 256 * 3) {
    colourTable.push(0);
  }

  const parts: Buffer[] = [
    Buffer.from('GIF89a'),
    Buffer.from([...littleEndian(width), ...littleEndian(height), 0xf7, 0, 0]),
    Buffer.from(colourTable),
    Buffer.from([0x21, 0xff, 0x0b]),
    Buffer.from('NETSCAPE2.0'),
    Buffer.from([0x03, 0x01, 0x00, 0x00, 0x00]),
  ];

  let previous: Uint8Array | undefined;
  for (const frame of frames) {
    const pixels = indexedPixels(frame, palette, indexByBucket);
    const changed = previous
      ? pixels.map((index, position) => (index === previous?.[position] ? TRANSPARENT : index))
      : pixels;
    const disposeInPlace = 1 << 2;
    const usesTransparency = previous ? 1 : 0;
    const delayInHundredths = Math.max(2, Math.round(frame.delayMs / 10));
    parts.push(
      Buffer.from([
        0x21,
        0xf9,
        0x04,
        disposeInPlace | usesTransparency,
        ...littleEndian(delayInHundredths),
        TRANSPARENT,
        0,
        0x2c,
        ...littleEndian(0),
        ...littleEndian(0),
        ...littleEndian(width),
        ...littleEndian(height),
        0,
        8,
      ]),
      subBlocks(lzwEncode(changed)),
    );
    previous = pixels;
  }
  parts.push(Buffer.from([0x3b]));
  return Buffer.concat(parts);
}
