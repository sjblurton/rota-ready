import { cva } from 'class-variance-authority';
import { cn } from '@/shadcn/lib/utils';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';

const list = cva('flex text-sm font-medium', {
  variants: {
    look: { dialog: 'flex-col gap-1.5 border-b pb-3', row: 'flex-wrap gap-x-3 gap-y-1' },
  },
});

type ShiftMarkListProps = {
  look: 'dialog' | 'row';
  label: string;
  marks: { mark: keyof typeof shiftMarks; words: string }[];
};

export function ShiftMarkList({ look, label, marks }: ShiftMarkListProps) {
  if (marks.length === 0) {
    return null;
  }
  return (
    <ul aria-label={label} className={list({ look })}>
      {marks.map(({ mark, words }) => {
        const { icon: Icon } = shiftMarks[mark];
        return (
          <li key={mark} className={cn('flex items-start gap-2', mark === 'needsCover' && 'text-needs-cover')}>
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {words}
          </li>
        );
      })}
    </ul>
  );
}
