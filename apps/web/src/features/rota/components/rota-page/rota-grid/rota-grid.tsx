import type { ReactNode } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DaySheet } from './day-sheet/day-sheet';
import { ComputerRotaGrid } from './computer-rota-grid/computer-rota-grid';
import { PhoneRotaGrid } from './phone-rota-grid/phone-rota-grid';
import { OpenedShiftDialog } from './opened-shift-dialog/opened-shift-dialog';

interface RotaGridProps {
  rotaRef: RotaRef;
  today: string;
  phoneNotice?: ReactNode;
}

export function RotaGrid({ rotaRef, today, phoneNotice }: RotaGridProps) {
  const isPhone = usePhoneLayout();
  return (
    <DaySheet rotaRef={rotaRef} today={today}>
      {isPhone ? (
        <PhoneRotaGrid rotaRef={rotaRef} today={today} notice={phoneNotice} />
      ) : (
        <ComputerRotaGrid rotaRef={rotaRef} today={today} />
      )}
      <OpenedShiftDialog rotaRef={rotaRef} />
    </DaySheet>
  );
}
