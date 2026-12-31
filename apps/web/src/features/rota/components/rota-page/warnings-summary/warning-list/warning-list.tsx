import { Button } from '@/shadcn/components/ui/button';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import type { WarningLine } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';

function moveFocusTo(target: HTMLElement | undefined) {
  target?.scrollIntoView({ block: 'center' });
  target?.focus({ preventScroll: true });
}

const looks = {
  links: {
    list: 'flex flex-col items-start gap-1 pl-6',
    item: '',
    button: 'h-auto p-0 text-left font-normal whitespace-normal text-warning-foreground',
  },
  line: {
    list: 'min-w-0',
    item: '',
    button: 'block h-auto w-full truncate p-0 text-left text-sm font-normal text-warning-foreground',
  },
  rows: {
    list: 'flex flex-col',
    item: 'border-t border-current/25',
    button:
      'h-auto w-full justify-start rounded-none px-0 py-2.5 text-left text-base leading-snug font-normal whitespace-normal text-warning-foreground',
  },
} as const;

type WarningListProps = { label: string; lines: WarningLine[]; look?: keyof typeof looks };

export function WarningList({ label, lines, look = 'links' }: WarningListProps) {
  const classNames = looks[look];
  const focusTargets = useRotaFocusTargets();
  if (lines.length === 0) {
    return null;
  }
  return (
    <ul aria-label={label} className={classNames.list}>
      {lines.map((line) => (
        <li key={line.key} className={classNames.item}>
          <Button
            type="button"
            variant="link"
            size="sm"
            className={classNames.button}
            onClick={() => moveFocusTo(focusTargets.find(line.targetId))}
          >
            {line.text}
          </Button>
        </li>
      ))}
    </ul>
  );
}
