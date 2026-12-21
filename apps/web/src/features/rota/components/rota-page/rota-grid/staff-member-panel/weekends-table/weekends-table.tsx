import { formatYearlyDate, type DaysWorked } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { DayWorkedWord } from '../day-worked-word/day-worked-word';

const WEEKEND_DAYS_COUNTED = 8;

type WeekendsTableProps = { weekends: DaysWorked['weekends']; lastWeekendDays: DaysWorked['lastWeekendDays'] };

export function WeekendsTable({ weekends, lastWeekendDays }: WeekendsTableProps) {
  const { t } = useTranslation();
  const { worked, recorded } = lastWeekendDays;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">{t('rota.staffPanel.weekends.heading')}</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('rota.staffPanel.weekends.weekend')}</TableHead>
            <TableHead>{t('rota.staffPanel.weekends.saturday')}</TableHead>
            <TableHead>{t('rota.staffPanel.weekends.sunday')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {weekends.map(({ saturday, sunday }, index) => (
            <TableRow key={saturday.date}>
              <TableCell>
                {index === 0 ? t('rota.staffPanel.weekends.thisOne') : formatYearlyDate(saturday.date)}
              </TableCell>
              <TableCell>
                <DayWorkedWord state={saturday.state} />
              </TableCell>
              <TableCell>
                <DayWorkedWord state={sunday.state} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-sm text-muted-foreground">
        {recorded === 0 && t('rota.staffPanel.weekends.noRecord')}
        {recorded === WEEKEND_DAYS_COUNTED && t('rota.staffPanel.weekends.total', { worked })}
        {recorded > 0 &&
          recorded < WEEKEND_DAYS_COUNTED &&
          t('rota.staffPanel.weekends.totalOnRecord', { worked, recorded })}
      </p>
    </section>
  );
}
