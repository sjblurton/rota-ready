import { TriangleAlert } from 'lucide-react';
import type { WarningLine } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';

interface PublishWarningsPersonProps {
  name: string;
  lines: WarningLine[];
}

export function PublishWarningsPerson({ name, lines }: PublishWarningsPersonProps) {
  return (
    <li className="border-t pt-4 pb-1">
      <h4 className="mb-2 text-base font-semibold">{name}</h4>
      <ul>
        {lines.map((line) => (
          <li key={line.key} className="mb-3 flex gap-2.5 text-[0.9375rem] leading-normal">
            <TriangleAlert aria-hidden="true" className="mt-1 size-4 shrink-0 text-warning-border" />
            <span className="min-w-0 break-words">{line.textWithoutName}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}
