export const POINTER = { id: 'gif-pointer', travelMs: 400, tapShownMs: 600 };

type ShowPointerArguments = { id: string; travelMs: number; tapShownMs: number };

export function showPointer({ id, travelMs, tapShownMs }: ShowPointerArguments) {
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

type SlidePointerArguments = { id: string; x: number; y: number };

export function slidePointer({ id, x, y }: SlidePointerArguments) {
  const pointer = document.querySelector<HTMLElement>(`#${id}`);
  if (pointer) {
    pointer.style.transform = `translate(${x}px,${y}px)`;
  }
}
