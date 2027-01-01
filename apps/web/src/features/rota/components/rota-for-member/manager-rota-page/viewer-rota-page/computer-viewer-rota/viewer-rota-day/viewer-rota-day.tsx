import { formatLocalDate, type ViewedShift, type ViewedStaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DayHeadButton } from '@/features/rota/components/day-head-button/day-head-button';
import { DaySheetTrigger } from '@/features/rota/components/day-sheet-trigger/day-sheet-trigger';
import { ShiftResponseBadge } from '@/features/staff-links/components/shift-response-badge/shift-response-badge';
import { Badge } from '@/shadcn/components/ui/badge';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';

interface ViewedShiftOfDay {
  shift: ViewedShift;
  staffMember: ViewedStaffMember | undefined;
  times: string;
}

interface ViewerRotaDayProps {
  day: RotaDay;
  shifts: ViewedShiftOfDay[];
}

export function ViewerRotaDay({ day, shifts }: ViewerRotaDayProps) {
  const { t } = useTranslation();
  return (
    <Card aria-label={formatLocalDate(day.date)} look={day.isToday ? 'today' : 'boxed'}>
      <CardHeader>
        <CardTitle look="day">
          <h3>
            <DaySheetTrigger date={day.date}>
              <DayHeadButton className="items-start justify-center">{formatLocalDate(day.date)}</DayHeadButton>
            </DaySheetTrigger>
          </h3>
          {day.isToday && <Badge variant="secondary">{t('rota.day.today')}</Badge>}
          {day.isClosed && <Badge variant="outline">{t('rota.day.closed')}</Badge>}
          {day.bankHolidayTitle && <Badge variant="outline">{day.bankHolidayTitle}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {shifts.length === 0 && <p className="text-sm text-muted-foreground">{t('rota.viewer.nothingThisDay')}</p>}
        <ul className="flex flex-col gap-3">
          {shifts.map(({ shift, staffMember, times }) => (
            <li key={shift.id} className="flex flex-col gap-1">
              <span className="font-medium">{staffMember?.name}</span>
              <span className="text-sm">{times}</span>
              <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {shift.role}
                <ShiftResponseBadge shift={shift} />
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
