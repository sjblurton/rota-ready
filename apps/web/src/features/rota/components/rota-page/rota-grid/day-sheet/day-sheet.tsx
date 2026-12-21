import { formatLocalDate } from '@rota-ready/shared';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DaySheetBody } from './day-sheet-body/day-sheet-body';

interface DaySheetProps {
  rotaRef: RotaRef;
  today: string;
  date: string;
  trigger: ReactNode;
}

export function DaySheet({ rotaRef, today, date, trigger }: DaySheetProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [shownDate, setShownDate] = useState(date);

  function changeOpen(isNextOpen: boolean) {
    setShownDate(date);
    setIsOpen(isNextOpen);
  }

  return (
    <FormDialog
      open={isOpen}
      onOpenChange={changeOpen}
      trigger={trigger}
      title={formatLocalDate(shownDate)}
      description={t('rota.daySheet.description')}
    >
      <DaySheetBody rotaRef={rotaRef} today={today} date={shownDate} onDateChange={setShownDate} />
    </FormDialog>
  );
}
