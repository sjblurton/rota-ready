import { SCREEN_SIZE, type ScreenSize } from './report.ts';

type AimPointerArguments = {
  size: ScreenSize;
  moveMouse: () => Promise<unknown>;
  slideDrawing: () => Promise<unknown>;
};

export async function aimPointer({ size, moveMouse, slideDrawing }: AimPointerArguments) {
  await (size === SCREEN_SIZE.phone ? slideDrawing() : moveMouse());
}
