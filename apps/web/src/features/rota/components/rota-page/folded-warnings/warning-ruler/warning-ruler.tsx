import { TriangleAlert } from 'lucide-react';
import type { Ref } from 'react';

interface WarningRulerProps {
  words: string;
  ref: Ref<HTMLDivElement>;
}

export function WarningRuler({ words, ref }: WarningRulerProps) {
  return (
    <div aria-hidden="true" className="invisible absolute inset-x-0 h-0 overflow-hidden">
      <div ref={ref} className="flex w-max items-center gap-2 border px-3 text-sm">
        <TriangleAlert className="size-4 shrink-0" />
        <span data-words={words} className="whitespace-nowrap before:content-[attr(data-words)]" />
      </div>
    </div>
  );
}
