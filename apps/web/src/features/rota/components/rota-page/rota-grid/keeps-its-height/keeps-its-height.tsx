import type { ReactNode } from 'react';

function heightOf(element: HTMLElement) {
  return Number(getComputedStyle(element).height.replace('px', '')) || 0;
}

function holdTallestHeight(element: HTMLDivElement | null) {
  if (!element) {
    return;
  }
  let width = element.offsetWidth;
  let tallest = 0;

  function hold(height: number) {
    tallest = height;
    element?.style.setProperty('min-height', `${height}px`);
  }

  function startAgain() {
    if (!element) {
      return;
    }
    const nested = [...element.querySelectorAll<HTMLElement>('[data-keeps-height]')];
    for (const holder of [element, ...nested]) {
      holder.style.removeProperty('min-height');
    }
    for (const holder of nested) {
      holder.style.setProperty('min-height', `${heightOf(holder)}px`);
    }
    hold(heightOf(element));
  }

  const observer = new ResizeObserver(([entry]) => {
    if (element.offsetWidth !== width) {
      width = element.offsetWidth;
      requestAnimationFrame(startAgain);
      return;
    }
    const height = entry?.borderBoxSize[0]?.blockSize ?? 0;
    if (height > tallest) {
      hold(height);
    }
  });
  observer.observe(element);
  return () => observer.disconnect();
}

export function KeepsItsHeight({ children }: { children: ReactNode }) {
  return (
    <div ref={holdTallestHeight} data-keeps-height className="flex shrink-0 flex-col gap-4">
      {children}
    </div>
  );
}
