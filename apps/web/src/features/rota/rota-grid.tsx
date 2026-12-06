import { rotaStatus, type StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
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
import {
  RestBadge,
  WeeklyRestBadge,
  dailyRestWarningsOn,
  rotaRowNameId,
  weeklyRestWarningsOf,
} from '@/features/rota/rest-warnings';
import {
  CornerFlag,
  WeeklyMark,
  cellPrototypeClass,
  useRestVariant,
  warnedSides,
  weeklyNameClass,
} from '@/features/rota/rest-badge-prototype';
import { RotaDayHead, rotaDayCellClassName, rotaDaysOf } from '@/features/rota/rota-days';
import { useRotaWeek, type RotaRef } from '@/features/rota/rota-queries';
import { layOutShifts } from '@/features/rota/shift-layout';
import { useShiftTimesFormat } from '@/features/rota/shift-times-format';
import { ShiftResponseWithReason } from '@/features/staff-links/shift-response-badge';

interface RotaGridProps {
  rotaRef: RotaRef;
  today: string;
}

export function RotaGrid({ rotaRef, today }: RotaGridProps) {
  const { t } = useTranslation();
  const variant = useRestVariant();
  const {
    status,
    shifts,
    removedShifts,
    closedDates,
    bankHolidays,
    restWarnings,
    staffMembersOnRota,
    staffMembersRemovedFromRota,
    timeZone,
  } = useRotaWeek(rotaRef);
  const showResponses = status === rotaStatus.published;
  const days = rotaDaysOf(rotaRef.weekStart, today, closedDates, bankHolidays);
  const weekEnded = days.every(({ isPast }) => isPast);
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
            <RotaDayHead key={day.date} day={day} />
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...staffMembersOnRota, ...staffMembersRemovedFromRota].map((staffMember) => (
          <TableRow key={staffMember.id}>
            <TableCell className="align-top">
              <div className="flex flex-col items-start gap-1">
                <div className="flex flex-wrap items-center gap-1">
                  <span
                    id={rotaRowNameId(staffMember.id)}
                    tabIndex={-1}
                    className={cn(
                      removedFromRota.has(staffMember.id) ? 'font-medium text-muted-foreground line-through' : 'font-medium',
                      weeklyRestWarningsOf(restWarnings, staffMember.id).length > 0 && weeklyNameClass(variant),
                    )}
                  >
                    {staffMember.name}
                  </span>
                  {weeklyRestWarningsOf(restWarnings, staffMember.id).map((warning) =>
                    variant === 'A' ? (
                      <WeeklyRestBadge key={warning.rule} longestRestMinutes={warning.longestRestMinutes} />
                    ) : (
                      <WeeklyMark key={warning.rule} variant={variant} />
                    ),
                  )}
                </div>
                <span className="text-xs text-muted-foreground">{staffMember.usualRole.name}</span>
                {removedFromRota.has(staffMember.id) && (
                  <Badge variant="secondary">{t('rota.removeRow.removedFromRota')}</Badge>
                )}
                {canRemove(staffMember) && <RemoveFromRotaButton rotaRef={rotaRef} staffMember={staffMember} />}
              </div>
            </TableCell>
            {days.map((day) => {
              const sides = warnedSides(
                restWarnings,
                shiftsIn(staffMember.id, day.date).map(({ shift }) => shift.id),
              );
              return (
              <TableCell
                key={day.date}
                className={cn('h-px align-top', rotaDayCellClassName(day), cellPrototypeClass(variant, sides))}
              >
                {variant === 'D' && sides.any && <CornerFlag />}
                <div className="flex h-full min-w-24 flex-col items-start gap-1">
                {shiftsIn(staffMember.id, day.date).map(({ shift, times }) => (
                  <div key={shift.id} className="flex flex-col items-start gap-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <EditShiftDialog
                        rotaRef={rotaRef}
                        shift={shift}
                        times={times}
                      />
                      {variant === 'A' && dailyRestWarningsOn(restWarnings, shift.id).length > 0 && <RestBadge />}
                    </div>
                    {shift.roleId !== staffMember.usualRole.id && (
                      <span className="text-xs font-medium">{shift.role}</span>
                    )}
                    {day.isClosed && (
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
                {removedShiftsIn(staffMember.id, day.date).map(({ shift, times }) => (
                  <div key={shift.id} className="flex flex-col items-start gap-1">
                    <span className="text-sm text-muted-foreground line-through">{times}</span>
                    <Badge variant="secondary">{t('rota.removed')}</Badge>
                  </div>
                ))}
                {!removedFromRota.has(staffMember.id) && (
                  <AddShiftDialog rotaRef={rotaRef} staffMember={staffMember} day={day.date} />
                )}
                </div>
              </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
