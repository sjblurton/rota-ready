import type { ReactNode } from 'react';

function holdTallestHeight(element: HTMLDivElement | null) {
  if (!element) {
    return;
  }
  let width = element.offsetWidth;
  let tallest = 0;
  const observer = new ResizeObserver(([entry]) => {
    if (element.offsetWidth !== width) {
      width = element.offsetWidth;
      tallest = 0;
      requestAnimationFrame(() => (element.style.minHeight = ''));
      return;
    }
    const height = entry?.borderBoxSize[0]?.blockSize ?? 0;
    if (height <= tallest) {
      return;
    }
    tallest = height;
    element.style.minHeight = `${height}px`;
  });
  observer.observe(element);
  return () => observer.disconnect();
}

export function KeepsItsHeight({ children }: { children: ReactNode }) {
  return (
    <div ref={holdTallestHeight} className="flex shrink-0 flex-col gap-4">
      {children}
    </div>
  );
}
