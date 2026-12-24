import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { rotaDayCellClassName, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { PhoneDayHead, type RenderDayHead } from './phone-day-head/phone-day-head';
import { PhoneRowHeading } from './phone-row-heading/phone-row-heading';

interface PhoneGridCell {
  unavailableTint: string | null;
  content: ReactNode;
}

export interface PhoneGridRow {
  staffMember: { id: string; name: string };
  opener?: (details: ReactNode) => ReactNode;
  action?: ReactNode;
  isRemoved: boolean;
  hours: ReactNode;
  badges: ReactNode;
  cell: (day: RotaDay) => PhoneGridCell;
}

interface PhoneGridTableProps {
  days: RotaDay[];
  rows: PhoneGridRow[];
  renderDayHead?: RenderDayHead;
  notice?: ReactNode;
}

export function PhoneGridTable({ days, rows, renderDayHead, notice }: PhoneGridTableProps) {
  const { t } = useTranslation();
  return (
    <table aria-label={t('rota.title')} tabIndex={-1} className="w-full table-fixed border-collapse text-sm">
      <thead className="sticky top-0 z-10 bg-card">
        <tr>
          {days.map((day) => (
            <PhoneDayHead key={day.date} day={day} renderDayHead={renderDayHead} />
          ))}
        </tr>
      </thead>
      {notice && (
        <tbody>
          <tr>
            <td colSpan={days.length}>{notice}</td>
          </tr>
        </tbody>
      )}
      {rows.map(({ staffMember, opener, action, isRemoved, hours, badges, cell }) => (
        <tbody key={staffMember.id}>
          <tr>
            <PhoneRowHeading
              staffMember={staffMember}
              opener={opener}
              action={action}
              isRemoved={isRemoved}
              hours={hours}
              badges={badges}
            />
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
  );
}
