import { ChevronLeft, ChevronRight } from 'lucide-react';
import { createPortal } from 'react-dom';
import { usePrototypeVariant } from '@/features/rota/components/rota-page/use-prototype-variant/use-prototype-variant';
import { useArrowKeys } from './use-arrow-keys';

const labels = { previous: 'Previous variant', next: 'Next variant' };

export function PrototypeSwitcher() {
  const { variant, name, step } = usePrototypeVariant();
  useArrowKeys(step);

  return createPortal(
    <div
      data-prototype-switcher
      className="pointer-events-auto fixed bottom-3 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-3 rounded-full bg-black px-3 py-1.5 text-sm font-semibold text-white shadow-lg"
    >
      <button type="button" aria-label={labels.previous} onClick={() => step(-1)}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <span>{`Prototype ${variant}: ${name}`}</span>
      <button type="button" aria-label={labels.next} onClick={() => step(1)}>
        <ChevronRight aria-hidden="true" />
      </button>
    </div>,
    document.body,
  );
}
