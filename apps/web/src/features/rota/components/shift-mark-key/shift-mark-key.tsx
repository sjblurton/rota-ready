import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { KeySwatch } from '@/features/rota/components/key-swatch/key-swatch';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';

const box = 'border-transparent bg-shift text-shift-foreground';

const swatches = {
  needsCover: 'border-transparent bg-needs-cover text-needs-cover-foreground',
  notSeen: box,
  changed: box,
  note: box,
  seen: box,
  more: box,
  warning: cn(box, 'border-2 border-warning-border'),
  drafted: cn(box, 'border-2 border-dashed border-primary'),
  removed: 'border-dashed border-muted-foreground whitespace-nowrap text-muted-foreground line-through',
} as const;

type KeyedMark = keyof typeof swatches;

const keyWords = {
  needsCover: shiftMarks.needsCover.words,
  notSeen: 'rota.shiftMarkKey.notSeen',
  changed: shiftMarks.changed.words,
  note: shiftMarks.note.words,
  seen: shiftMarks.seen.words,
  more: 'rota.shiftMarkKey.more',
  warning: shiftMarks.warning.words,
  drafted: shiftMarks.drafted.words,
  removed: 'rota.shiftMarkKey.removed',
} as const satisfies Record<KeyedMark, ParseKeys>;

const keyedMarks = [
  'needsCover',
  'notSeen',
  'changed',
  'note',
  'seen',
  'more',
  'warning',
  'drafted',
  'removed',
] as const satisfies KeyedMark[];

const swatchTexts = {
  more: 'rota.shiftMarkKey.moreMark',
  removed: 'rota.shiftMarkKey.removedMark',
} as const satisfies Partial<Record<KeyedMark, ParseKeys>>;

export function ShiftMarkKey() {
  const { t } = useTranslation();
  return (
    <ul aria-label={t('rota.shiftMarkKey.label')} className="flex flex-col gap-2 border-t pt-3 text-sm">
      {keyedMarks.map((mark) => (
        <li key={mark} className="flex items-center gap-2">
          {mark === 'more' || mark === 'removed' ? (
            <KeySwatch className={swatches[mark]} text={t(swatchTexts[mark])} />
          ) : (
            <KeySwatch className={swatches[mark]} icon={shiftMarks[mark].icon} />
          )}
          {t(keyWords[mark])}
        </li>
      ))}
    </ul>
  );
}
