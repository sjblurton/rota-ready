import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { rotaDayCellClassName, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { PhoneDayHead } from './phone-day-head/phone-day-head';
import { PhoneRowHeading } from './phone-row-heading/phone-row-heading';
import { useSwipeWeeks } from './use-swipe-weeks/use-swipe-weeks';

interface PhoneGridCell {
  unavailableTint: string | null;
  content: ReactNode;
}

export interface PhoneGridRow {
  staffMember: { id: string; name: string };
  isRemoved: boolean;
  hours: ReactNode;
  badges: ReactNode;
  cell: (day: RotaDay) => PhoneGridCell;
}

interface PhoneGridTableProps {
  rotaRef: RotaRef;
  days: RotaDay[];
  rows: PhoneGridRow[];
}

export function PhoneGridTable({ rotaRef, days, rows }: PhoneGridTableProps) {
  const { t } = useTranslation();
  const swipe = useSwipeWeeks(rotaRef);
  return (
    <div className="touch-pan-y touch-pinch-zoom" {...swipe}>
      <table aria-label={t('rota.title')} className="w-full table-fixed border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr>
            {days.map((day) => (
              <PhoneDayHead key={day.date} day={day} />
            ))}
          </tr>
        </thead>
        {rows.map(({ staffMember, isRemoved, hours, badges, cell }) => (
          <tbody key={staffMember.id}>
            <tr>
              <PhoneRowHeading staffMember={staffMember} isRemoved={isRemoved} hours={hours} badges={badges} />
            </tr>
            <tr>
              {days.map((day) => {
                const { unavailableTint, content } = cell(day);
                return (
                  <td key={day.date} className={cn('p-px align-top', rotaDayCellClassName(day, unavailableTint))}>
                    {content}
                  </td>
                );
              })}
            </tr>
          </tbody>
        ))}
      </table>
    </div>
  );
}
