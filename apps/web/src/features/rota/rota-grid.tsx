import { formatLocalDate, rotaStatus, weekDays, type StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AddShiftDialog } from '@/features/rota/add-shift-dialog';
import { EditShiftDialog } from '@/features/rota/edit-shift-dialog';
import { RemoveFromRotaButton } from '@/features/rota/remove-from-rota-button';
import { useRotaWeek, type RotaRef } from '@/features/rota/rota-queries';
import { layOutShifts } from '@/features/rota/shift-layout';
import { useShiftTimesFormat } from '@/features/rota/shift-times-format';
import { ShiftResponseWithReason } from '@/features/staff-links/shift-response-badge';

interface RotaGridProps {
  rotaRef: RotaRef;
  weekEnded: boolean;
}

export function RotaGrid({ rotaRef, weekEnded }: RotaGridProps) {
  const { t } = useTranslation();
  const { status, shifts, removedShifts, closedDates, staffMembersOnRota, staffMembersRemovedFromRota, timeZone } =
    useRotaWeek(rotaRef);
  const showResponses = status === rotaStatus.published;
  const days = weekDays(rotaRef.weekStart);
  const { options: shiftTimesFormat } = useShiftTimesFormat(timeZone);
  const shiftsIn = layOutShifts(shifts, shiftTimesFormat);
  const removedShiftsIn = layOutShifts(removedShifts, shiftTimesFormat);
  const removedFromRota = new Set(staffMembersRemovedFromRota.map(({ id }) => id));
  const hasStartedShift = (staffMember: StaffMember) =>
    shifts.some(({ staffMemberId, started }) => staffMemberId === staffMember.id && started);
  const canRemove = (staffMember: StaffMember) =>
    !removedFromRota.has(staffMember.id) && !weekEnded && !hasStartedShift(staffMember);

  return (
    <Table aria-label={t('rota.title')}>
      <TableHeader>
        <TableRow>
          <TableHead>{t('rota.staffMember')}</TableHead>
          {days.map((day) => (
            <TableHead key={day}>{formatLocalDate(day)}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...staffMembersOnRota, ...staffMembersRemovedFromRota].map((staffMember) => (
          <TableRow key={staffMember.id}>
            <TableCell className="align-top">
              <div className="flex flex-col items-start gap-1">
                <span className={removedFromRota.has(staffMember.id) ? 'font-medium text-muted-foreground line-through' : 'font-medium'}>
                  {staffMember.name}
                </span>
                <span className="text-xs text-muted-foreground">{staffMember.usualRole.name}</span>
                {removedFromRota.has(staffMember.id) && (
                  <Badge variant="secondary">{t('rota.removeRow.removedFromRota')}</Badge>
                )}
                {canRemove(staffMember) && <RemoveFromRotaButton rotaRef={rotaRef} staffMember={staffMember} />}
              </div>
            </TableCell>
            {days.map((day) => (
              <TableCell key={day} className="h-px align-top">
                <div className="flex h-full min-w-24 flex-col items-start gap-1">
                {shiftsIn(staffMember.id, day).map(({ shift, times }) => (
                  <div key={shift.id} className="flex flex-col items-start gap-1">
                    <EditShiftDialog
                      rotaRef={rotaRef}
                      shift={shift}
                      times={times}
                    />
                    {shift.roleId !== staffMember.usualRole.id && (
                      <span className="text-xs font-medium">{shift.role}</span>
                    )}
                    {closedDates.includes(day) && (
                      <Badge variant="outline">{t('rota.venueClosed')}</Badge>
                    )}
                    {shift.noCloseTime && (
                      <Badge variant="destructive">{t('rota.noCloseTime')}</Badge>
                    )}
                    {shift.notes && (
                      <p className="text-xs whitespace-pre-line text-muted-foreground">
                        {shift.notes}
                      </p>
                    )}
                    {showResponses && (
                      <div className="flex flex-wrap items-center gap-1">
                        <ShiftResponseWithReason
                          response={shift.response}
                          started={shift.started}
                          declineReason={shift.declineReason}
                        />
                        {shift.changed && (
                          <Badge variant="secondary">{t('rota.changed')}</Badge>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {removedShiftsIn(staffMember.id, day).map(({ shift, times }) => (
                  <div key={shift.id} className="flex flex-col items-start gap-1">
                    <span className="text-sm text-muted-foreground line-through">{times}</span>
                    <Badge variant="secondary">{t('rota.removed')}</Badge>
                  </div>
                ))}
                {!removedFromRota.has(staffMember.id) && (
                  <AddShiftDialog rotaRef={rotaRef} staffMember={staffMember} day={day} />
                )}
                </div>
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
