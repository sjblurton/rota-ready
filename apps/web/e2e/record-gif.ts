import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Locator, Page, ViewportSize } from '@playwright/test';
import { gifOf, type Crop, type Shot } from './gif-of-shots';
import { required } from './required';

const POINTER_ID = 'gif-pointer';
const POINTER_TRAVEL_MS = 400;
const READING_MS = 700;
const TYPING_DELAY_MS = 60;
const LAST_FRAME_HOLD_MS = 2000;
const TAP_SHOWN_MS = 600;
const AROUND_THE_PART_PX = 8;
const MAX_GIF_BYTES = 1_000_000;
const POINTER = { id: POINTER_ID, travelMs: POINTER_TRAVEL_MS, tapShownMs: TAP_SHOWN_MS };

type GifSteps = {
  press: (target: Locator) => Promise<void>;
  type: (field: Locator, text: string) => Promise<void>;
};

type ShowPointerArguments = { id: string; travelMs: number; tapShownMs: number };

function showPointer({ id, travelMs, tapShownMs }: ShowPointerArguments) {
  if (document.querySelector(`#${id}`)) {
    return;
  }
  const pointer = document.createElement('div');
  pointer.id = id;
  pointer.setAttribute('aria-hidden', 'true');
  pointer.style.cssText = `position:fixed;left:-14px;top:-14px;width:28px;height:28px;box-sizing:border-box;border-radius:50%;background:rgba(234,88,12,0.55);border:2px solid white;pointer-events:none;z-index:2147483647;transform:translate(${window.innerWidth / 2}px,${window.innerHeight / 2}px);transition:transform ${travelMs}ms ease-in-out !important`;
  document.documentElement.append(pointer);
  const follow = ({ clientX, clientY }: PointerEvent) => {
    pointer.style.transform = `translate(${clientX}px,${clientY}px)`;
  };
  document.addEventListener('pointermove', follow, { capture: true });
  document.addEventListener(
    'pointerdown',
    (event) => {
      follow(event);
      const ring = '0 0 0 10px rgba(234,88,12,0.3)';
      pointer.animate([{ boxShadow: ring }, { boxShadow: ring }], tapShownMs);
    },
    { capture: true },
  );
}

async function boxWhileShown(part: Locator) {
  if (!(await part.isVisible())) {
    return null;
  }
  return part.boundingBox({ timeout: 500 }).catch(() => null);
}

function around(boxes: Crop[], viewport: ViewportSize): Crop {
  const lefts = boxes.map((box) => box.x);
  const tops = boxes.map((box) => box.y);
  const rights = boxes.map((box) => box.x + box.width);
  const bottoms = boxes.map((box) => box.y + box.height);
  const x = Math.max(0, Math.floor(Math.min(...lefts)) - AROUND_THE_PART_PX);
  const y = Math.max(0, Math.floor(Math.min(...tops)) - AROUND_THE_PART_PX);
  const right = Math.ceil(Math.max(...rights)) + AROUND_THE_PART_PX;
  const bottom = Math.ceil(Math.max(...bottoms)) + AROUND_THE_PART_PX;
  return { x, y, width: Math.min(viewport.width, right) - x, height: Math.min(viewport.height, bottom) - y };
}

function pointingSteps(page: Page): GifSteps {
  async function press(target: Locator) {
    await page.evaluate(showPointer, POINTER);
    await target.scrollIntoViewIfNeeded();
    const box = required(await target.boundingBox(), 'The target of a GIF step is not on screen');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(POINTER_TRAVEL_MS);
    await target.click();
    await sleep(READING_MS);
  }

  return {
    press,
    type: async (field, text) => {
      await press(field);
      await field.clear();
      await field.pressSequentially(text, { delay: TYPING_DELAY_MS });
      await sleep(READING_MS);
    },
  };
}

const plainSteps: GifSteps = {
  press: (target) => target.click(),
  type: (field, text) => field.fill(text),
};

type StartGifArguments = { name: string };

export async function startGif(part: Locator, { name }: StartGifArguments) {
  const directory = process.env.E2E_GIFS;
  if (!directory) {
    return { ...plainSteps, stop: () => Promise.resolve() };
  }
  const page = part.page();
  const browser = required(page.context().browser(), 'Recording a GIF needs a browser');
  const viewport = required(page.viewportSize(), 'Recording a GIF needs a viewport');
  const shots: Shot[] = [];
  const boxes: Crop[] = [];
  async function shoot() {
    const box = await boxWhileShown(part);
    if (box) {
      boxes.push(box);
    }
    const png = await page.screenshot({ scale: 'css' });
    if (!shots.at(-1)?.png.equals(png)) {
      shots.push({ png, at: performance.now() });
    }
  }

  await page.evaluate(showPointer, POINTER);
  await shoot();
  const stopped = new AbortController();
  async function film() {
    while (!stopped.signal.aborted) {
      await shoot();
    }
  }
  const filming = (async () => {
    try {
      await film();
      return null;
    } catch (error) {
      return { error };
    }
  })();
  await sleep(READING_MS);

  async function stop(folder: string) {
    stopped.abort();
    const failure = await filming;
    if (failure) {
      throw failure.error;
    }
    await shoot();
    shots.push({
      png: required(shots.at(-1), 'The GIF has no frames').png,
      at: performance.now() + LAST_FRAME_HOLD_MS,
    });
    await page.evaluate((id) => document.querySelector(`#${id}`)?.remove(), POINTER_ID);

    const crop = around(boxes, viewport);
    if (!(crop.width > 0 && crop.height > 0)) {
      throw new Error(`${name}.gif has nothing to show: its part was never on screen while recording`);
    }
    const gif = await gifOf(browser, { shots, crop });
    const file = path.join(folder, `${name}.gif`);
    mkdirSync(folder, { recursive: true });
    writeFileSync(file, gif);
    const [first, last] = [
      required(shots[0], 'The GIF has no frames'),
      required(shots.at(-1), 'The GIF has no frames'),
    ];
    const seconds = (last.at - first.at) / 1000;
    process.stdout.write(
      `${file}: ${crop.width}×${crop.height}, ${seconds.toFixed(1)} s, ${Math.round(gif.byteLength / 1000)} KB\n`,
    );
    if (gif.byteLength > MAX_GIF_BYTES) {
      throw new Error(`${name}.gif is over 1 MB, too big for mobile data: record fewer steps or a smaller part`);
    }
  }

  return { ...pointingSteps(page), stop: () => stop(directory) };
}
