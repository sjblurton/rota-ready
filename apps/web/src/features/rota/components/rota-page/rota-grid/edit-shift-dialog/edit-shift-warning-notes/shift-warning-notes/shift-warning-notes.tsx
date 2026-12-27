import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';
import type { ShiftWarningSentence } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';

export function ShiftWarningNotes({ sentences }: { sentences: ShiftWarningSentence[] }) {
  const { icon: WarningIcon } = shiftMarks.warning;
  return (
    <ul aria-live="polite" className={sentences.length === 0 ? 'sr-only' : 'flex flex-col gap-2'}>
      {sentences.map((sentence) => (
        <li
          key={sentence.id}
          className="flex items-start gap-2 rounded-md border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground"
        >
          <WarningIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {sentence.text}
        </li>
      ))}
    </ul>
  );
}
