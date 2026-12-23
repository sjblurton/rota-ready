import { Button } from '@/shadcn/components/ui/button';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import type { WarningLine } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';

function moveFocusTo(target: HTMLElement | undefined) {
  target?.scrollIntoView({ block: 'center' });
  target?.focus({ preventScroll: true });
}

type WarningListProps = { label: string; lines: WarningLine[] };

export function WarningList({ label, lines }: WarningListProps) {
  const focusTargets = useRotaFocusTargets();
  if (lines.length === 0) {
    return null;
  }
  return (
    <ul aria-label={label} className="flex flex-col items-start gap-1 pl-6">
      {lines.map((line) => (
        <li key={line.key}>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-left font-normal whitespace-normal text-warning-foreground"
            onClick={() => moveFocusTo(focusTargets.find(line.targetId))}
          >
            {line.text}
          </Button>
        </li>
      ))}
    </ul>
  );
}
