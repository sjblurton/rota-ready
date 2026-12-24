import { formatShortWeekday, shiftFormValues, type Shift } from '@rota-ready/shared';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemTitle } from '@/components/item-title/item-title';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useHoursDuration } from '../../../../hours-duration/hours-duration';
import { RowButton } from '../../../../row-button/row-button';
import { ShiftWarningDescriptions } from '../../../../shift-warning-descriptions/shift-warning-descriptions';
import { useShiftSummary } from '../../../../use-shift-summary/use-shift-summary';
import { useShiftWarnings } from '../../../../use-shift-warnings/use-shift-warnings';
import { EditShiftDialog } from '../../../../edit-shift-dialog/edit-shift-dialog';
import { LineWarningMark } from './line-warning-mark/line-warning-mark';
import { useLineWarning } from './use-line-warning/use-line-warning';
import { shiftMinutes } from './shift-minutes/shift-minutes';

interface WeekShiftLineProps {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
  editRef: ComponentProps<typeof RowButton>['ref'];
  onAddAnother: (saved: Shift) => void;
}

export function WeekShiftLine({ rotaRef, shift, times, editRef, onAddAnother }: WeekShiftLineProps) {
  const { t } = useTranslation();
  const duration = useHoursDuration();
  const { timeZone } = useRotaWeek(rotaRef);
  const warnings = useShiftWarnings(rotaRef, shift);
  const summary = useShiftSummary({ rotaRef, shift, times });
  const { date } = shiftFormValues({ shift, timeZone });
  const lineWarning = useLineWarning({ rotaRef, shift, warned: warnings.sentences.length > 0 });
  const describedBy = [lineWarning?.id, warnings.describedBy].filter(Boolean).join(' ');
  return (
    <Item role="listitem" layout="ruled">
      <ItemContent layout="shrinking">
        <ItemTitle look="line">
          <b className="font-bold">{formatShortWeekday(date)}</b>{' '}
          {t('rota.staffPanel.thisWeek.line', { times, duration: duration(shiftMinutes(shift)) })}
          {lineWarning && (
            <>
              {' '}
              <LineWarningMark id={lineWarning.id} words={lineWarning.words} />
            </>
          )}
        </ItemTitle>
      </ItemContent>
      <ItemActions>
        <EditShiftDialog rotaRef={rotaRef} shift={shift} times={times} onAddAnother={onAddAnother}>
          <RowButton
            ref={editRef}
            aria-label={t('rota.editShift.label', summary)}
            aria-describedby={describedBy || undefined}
          >
            {t('rota.daySheet.edit')}
          </RowButton>
        </EditShiftDialog>
        <ShiftWarningDescriptions sentences={warnings.sentences} />
      </ItemActions>
    </Item>
  );
}
