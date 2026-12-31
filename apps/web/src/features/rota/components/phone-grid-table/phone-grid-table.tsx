import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { PhoneDayHead, type RenderDayHead } from './phone-day-head/phone-day-head';
import { PhoneRowHeading } from './phone-row-heading/phone-row-heading';

interface PhoneGridCell {
  tint: string;
  content: ReactNode;
}

export interface PhoneGridRow {
  staffMember: { id: string; name: string };
  opener?: (details: ReactNode) => ReactNode;
  isRemoved: boolean;
  isOwn?: boolean;
  footnote?: string;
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
    <div className="-mx-(--page-gutter)">
      <table aria-label={t('rota.title')} tabIndex={-1} className="h-px w-full table-fixed border-collapse text-sm">
        <colgroup>
          <col className="w-1.5" />
          <col span={days.length} />
          <col className="w-1.5" />
        </colgroup>
        <thead className="sticky top-0 z-10 bg-background">
          <tr>
            <td aria-hidden="true" className="border-y" />
            {days.map((day) => (
              <PhoneDayHead key={day.date} day={day} renderDayHead={renderDayHead} />
            ))}
            <td aria-hidden="true" className="border-y" />
          </tr>
        </thead>
        {notice && (
          <tbody>
            <tr>
              <td colSpan={days.length + 2} className="*:px-4">
                {notice}
              </td>
            </tr>
          </tbody>
        )}
        {rows.map(({ staffMember, opener, isRemoved, isOwn, footnote, hours, badges, cell }) => (
          <tbody
            key={staffMember.id}
            className={cn(
              'border-b',
              isOwn && 'border-l-4 border-l-primary bg-primary/5 [--muted-foreground:var(--foreground)]',
            )}
          >
            <tr>
              <PhoneRowHeading
                columns={days.length + 2}
                staffMember={staffMember}
                opener={opener}
                isRemoved={isRemoved}
                hours={hours}
                badges={badges}
              />
            </tr>
            <tr className="h-full">
              <td aria-hidden="true" />
              {days.map((day) => {
                const { tint, content } = cell(day);
                return (
                  <td
                    key={day.date}
                    className={cn(
                      'h-full px-px pt-1 pb-1 align-top',
                      tint,
                      day.isToday && 'border-x border-x-today-border',
                    )}
                  >
                    {content}
                  </td>
                );
              })}
              <td aria-hidden="true" />
            </tr>
            {footnote && (
              <tr>
                <td colSpan={days.length + 2} className="px-3.5 pb-1.5 text-xs text-muted-foreground">
                  {footnote}
                </td>
              </tr>
            )}
          </tbody>
        ))}
      </table>
    </div>
  );
}
