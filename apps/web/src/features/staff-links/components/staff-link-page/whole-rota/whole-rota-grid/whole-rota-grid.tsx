import {
  formatShortWeekday,
  localDateOf,
  type StaffLinkRota,
  type StaffLinkRotaPerson,
  type StaffLinkRotaShift,
} from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { PhoneGridTable, type PhoneGridRow } from '@/features/rota/components/phone-grid-table/phone-grid-table';
import { tintOf, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { RotaShiftBox } from './rota-shift-box/rota-shift-box';

interface WholeRotaGridProps {
  rota: StaffLinkRota;
  days: RotaDay[];
  timeZone: string;
  ownId: string;
}

export function WholeRotaGrid({ rota, days, timeZone, ownId }: WholeRotaGridProps) {
  const { t } = useTranslation();

  function dayOf(shift: StaffLinkRotaShift) {
    return localDateOf(new Date(shift.startsAt), timeZone);
  }

  function otherRolesOf(person: StaffLinkRotaPerson, shifts: StaffLinkRotaShift[]) {
    return shifts.flatMap((shift) => {
      if (!shift.role || shift.role === person.role) {
        return [];
      }
      return t('staffLink.wholeRota.otherRole', { day: formatShortWeekday(dayOf(shift)), role: shift.role });
    });
  }

  const rows = rota.staff.map((person): PhoneGridRow => {
    const isOwn = person.id === ownId;
    const shifts = rota.shifts
      .filter((shift) => shift.staffMemberId === person.id)
      .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
    return {
      staffMember: person,
      isOwn,
      isRemoved: false,
      hours: null,
      badges: (
        <>
          {isOwn && <Badge>{t('staffLink.wholeRota.you')}</Badge>}
          {person.role && <span className="text-sm text-muted-foreground">{person.role}</span>}
        </>
      ),
      footnote: otherRolesOf(person, shifts).join(' · '),
      cell: (day) => ({
        tint: tintOf(day),
        content: (
          <div className="flex h-full min-h-13 flex-col gap-1">
            {shifts
              .filter((shift) => dayOf(shift) === day.date)
              .map((shift) => (
                <RotaShiftBox key={shift.id} shift={shift} timeZone={timeZone} isOwn={isOwn} />
              ))}
          </div>
        ),
      }),
    };
  });

  return <PhoneGridTable days={days} rows={rows} />;
}
