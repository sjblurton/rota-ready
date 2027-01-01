import { dayWorkedState, formatLocalDate, type BigDayWorked, bigDayKind } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { DayWorkedWord } from '../day-worked-word/day-worked-word';

export function BigDaysTable({ bigDays }: { bigDays: BigDayWorked[] }) {
  const { t } = useTranslation();
  const recorded = bigDays.filter(({ lastTime }) => lastTime.state !== dayWorkedState.no_record);
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">{t('rota.staffPanel.bigDays.heading')}</h3>
      {recorded.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('rota.staffPanel.bigDays.noRecord')}</p>
      )}
      {recorded.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('rota.staffPanel.bigDays.day')}</TableHead>
              <TableHead>{t('rota.staffPanel.bigDays.lastTime')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recorded.map(({ kind, title, date, inThisWeek, lastTime }) => (
              <TableRow key={date}>
                <TableCell className="whitespace-normal">
                  <span className="block">
                    {kind === bigDayKind.bank_holiday ? title : t(`rota.staffPanel.bigDays.${kind}`)}
                    {inThisWeek && ` ${t('rota.staffPanel.bigDays.thisWeek')}`}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {formatLocalDate(lastTime.date, { withYear: true })}
                  </span>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <DayWorkedWord state={lastTime.state} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
