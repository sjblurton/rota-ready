import { formatLocalDate } from '@rota-ready/shared';
import { useState, type ReactNode } from 'react';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { WorkingCount } from './working-count/working-count';
import { DayAbout } from './day-about/day-about';
import { DaySheetBody } from './day-sheet-body/day-sheet-body';
import { PrototypeDialog } from '@/features/rota/components/rota-page/rota-grid/prototype-dialog/prototype-dialog';
import {
  usePrototypeVariant,
  type PrototypeVariant,
} from '@/features/rota/components/rota-page/use-prototype-variant/use-prototype-variant';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

const columns: Record<PrototypeVariant, string> = {
  A: '*:grid *:grid-cols-2 *:items-start *:gap-x-8 [&_[data-slot=dialog-footer]]:col-span-2',
  B: '',
  C: '*:grid *:grid-cols-[1fr_2fr] *:items-start *:gap-x-10 [&_[data-slot=dialog-footer]]:col-span-2 [&_section+section_[role=list]]:grid [&_section+section_[role=list]]:grid-cols-2 [&_section+section_[role=list]]:gap-x-8',
};

interface DaySheetProps {
  rotaRef: RotaRef;
  today: string;
  date: string;
  children: ReactNode;
}

export function DaySheet({ rotaRef, today, date, children }: DaySheetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [shownDate, setShownDate] = useState(date);

  function changeOpen(isNextOpen: boolean) {
    setShownDate(date);
    setIsOpen(isNextOpen);
  }

  const isPhone = usePhoneLayout();
  const { variant } = usePrototypeVariant();
  const title = formatLocalDate(shownDate);
  const description = (
    <>
      <DayAbout rotaRef={rotaRef} today={today} date={shownDate} />
      <WorkingCount rotaRef={rotaRef} today={today} date={shownDate} />
    </>
  );
  const body = <DaySheetBody rotaRef={rotaRef} today={today} date={shownDate} onDateChange={setShownDate} />;

  if (!isPhone) {
    return (
      <PrototypeDialog
        variant={variant}
        open={isOpen}
        onOpenChange={changeOpen}
        trigger={children}
        title={title}
        description={description}
      >
        <div className={columns[variant]}>{body}</div>
      </PrototypeDialog>
    );
  }

  return (
    <FormDialog open={isOpen} onOpenChange={changeOpen} trigger={children} title={title} description={description}>
      {body}
    </FormDialog>
  );
}
