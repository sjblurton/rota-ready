import { addDays, formatYearlyDate, type DepartmentDaysWorked } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { WeekendSquare } from '@/features/rota/components/weekend-square/weekend-square';
import { Badge } from '@/shadcn/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { WeekendsTotal } from './weekends-total/weekends-total';

const SATURDAY = 5;
const DAYS = ['saturday', 'sunday'] as const;

export function WeekendsTable({ weekends }: { weekends: DepartmentDaysWorked['weekends'] }) {
  const { t } = useTranslation();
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
          {weekends.map((weekend) => (
            <TableRow key={weekend.weekStart}>
              <TableCell>
                <span className="flex flex-wrap items-center gap-1.5">
                  {formatYearlyDate(addDays(weekend.weekStart, SATURDAY))}
                  {weekend.isDraft && <Badge variant="outline">{t('rota.status.draft')}</Badge>}
                </span>
              </TableCell>
              {DAYS.map((day) => (
                <TableCell key={day}>
                  <span className="flex items-center gap-1.5">
                    <WeekendSquare state={weekend[day]} />
                    {t(`rota.compare.state.${weekend[day]}`)}
                  </span>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <WeekendsTotal weekends={weekends} />
    </section>
  );
}
