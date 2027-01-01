import { localDateOf, rotaStatus, type RotaView } from '@rota-ready/shared';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { RotaStatusBadge } from '@/features/rota/components/rota-status-badge/rota-status-badge';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { ViewerRotaDay } from './viewer-rota-day/viewer-rota-day';

interface ComputerViewerRotaProps {
  rota: RotaView;
  days: RotaDay[];
  timeZone: string;
}

export function ComputerViewerRota({ rota, days, timeZone }: ComputerViewerRotaProps) {
  const { times } = useShiftTimesFormat(timeZone);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <RotaStatusBadge status={rota.status} />
      </div>
      {rota.status === rotaStatus.published && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {days.map((day) => (
            <ViewerRotaDay
              key={day.date}
              day={day}
              shifts={rota.shifts
                .filter((shift) => localDateOf(new Date(shift.startsAt), timeZone) === day.date)
                .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
                .map((shift) => ({
                  shift,
                  staffMember: rota.staff.find(({ id }) => id === shift.staffMemberId),
                  times: times(shift),
                }))}
            />
          ))}
        </div>
      )}
    </>
  );
}
