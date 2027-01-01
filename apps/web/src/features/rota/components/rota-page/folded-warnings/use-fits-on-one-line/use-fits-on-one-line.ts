import { useState } from 'react';

export function useFitsOnOneLine() {
  const [fits, setFits] = useState(true);

  function measure(ruler: HTMLElement | null) {
    const room = ruler?.parentElement;
    if (!ruler || !room) {
      return;
    }
    const observer = new ResizeObserver(() => setFits(ruler.offsetWidth <= room.clientWidth));
    observer.observe(room);
    observer.observe(ruler);
    return () => observer.disconnect();
  }

  return { measure, fits };
}
