import { formatYearlyDate, type DaysWorked } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { DayWorkedWord } from '../day-worked-word/day-worked-word';
import { WeekendsTotal } from './weekends-total/weekends-total';

type WeekendsTableProps = { weekends: DaysWorked['weekends']; lastWeekendDays: DaysWorked['lastWeekendDays'] };

export function WeekendsTable({ weekends, lastWeekendDays }: WeekendsTableProps) {
  const { t } = useTranslation();
  const { worked, recorded } = lastWeekendDays;
  return (
    <section className="@container flex flex-col gap-2">
      <h3 className="font-semibold">{t('rota.staffPanel.weekends.heading')}</h3>
      <Table className="[&_td]:whitespace-normal [&_th]:whitespace-normal @max-3xs:[&_td]:px-1 @max-3xs:[&_th]:px-1 @max-3xs:[&_th]:text-xs">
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
      <WeekendsTotal worked={worked} recorded={recorded} />
    </section>
  );
}
