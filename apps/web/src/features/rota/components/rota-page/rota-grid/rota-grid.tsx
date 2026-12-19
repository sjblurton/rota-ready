import { rotaStatus } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { Badge } from '@/shadcn/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { canRemoveFromRota } from './can-remove-from-rota/can-remove-from-rota';
import { AddShiftDialog } from './add-shift-dialog/add-shift-dialog';
import { EditShiftDialog } from './edit-shift-dialog/edit-shift-dialog';
import { RemoveFromRotaButton } from './remove-from-rota-button/remove-from-rota-button';
import { StaffHours } from './staff-hours/staff-hours';
import { WeeklyRestBadge } from './weekly-rest-badge/weekly-rest-badge';
import { weeklyRestWarningsOf } from './weekly-rest-warnings-of/weekly-rest-warnings-of';
import { rotaRowNameId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { RotaDayHead } from './rota-day-head/rota-day-head';
import { rotaDayCellClassName, rotaDaysOf } from '@/features/rota/components/rota-days/rota-days';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { layOutShifts } from './shift-layout/shift-layout';
import { WarningBadge } from '@/features/rota/components/rota-page/warning-badge/warning-badge';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { ShiftWarningBadges } from './shift-warning-badges/shift-warning-badges';
import { UnavailableDayCue } from './unavailable-day-cue/unavailable-day-cue';
import { unavailableDayCellClassName, useUnavailableOnRota } from './unavailable-on-rota/unavailable-on-rota';
import { ShiftResponseWithReason } from '@/features/staff-links/components/shift-response-with-reason/shift-response-with-reason';

interface RotaGridProps {
  rotaRef: RotaRef;
  today: string;
}

export function RotaGrid({ rotaRef, today }: RotaGridProps) {
  const { t } = useTranslation();
  const {
    status,
    shifts,
    removedShifts,
    closedDates,
    bankHolidays,
    restWarnings,
    hours,
    staffMembersOnRota,
    staffMembersRemovedFromRota,
    timeZone,
  } = useRotaWeek(rotaRef);
  const showResponses = status === rotaStatus.published;
  const days = rotaDaysOf({ weekStart: rotaRef.weekStart, today, closedDates, bankHolidays });
  const weekEnded = days.every(({ isPast }) => isPast);
  const { options: shiftTimesFormat } = useShiftTimesFormat(timeZone);
  const unavailableOn = useUnavailableOnRota(rotaRef);
  const shiftsIn = layOutShifts(shifts, shiftTimesFormat);
  const removedShiftsIn = layOutShifts(removedShifts, shiftTimesFormat);
  const removedFromRota = new Set(staffMembersRemovedFromRota.map(({ id }) => id));

  return (
    <Table aria-label={t('rota.title')} className="h-px">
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
          <TableRow key={staffMember.id} className="h-full">
            <TableCell className="max-w-44 align-top whitespace-normal">
              <div className="flex flex-col items-start gap-1">
                <span
                  id={rotaRowNameId(staffMember.id)}
                  tabIndex={-1}
                  className={
                    removedFromRota.has(staffMember.id)
                      ? 'font-medium wrap-anywhere text-muted-foreground line-through'
                      : 'font-medium wrap-anywhere'
                  }
                >
                  {staffMember.name}
                </span>
                <span className="text-xs text-muted-foreground">{staffMember.usualRole.name}</span>
                <StaffHours hours={hours.find(({ staffMemberId }) => staffMemberId === staffMember.id)} />
                {weeklyRestWarningsOf(restWarnings, staffMember.id).map((warning) => (
                  <WeeklyRestBadge key={warning.rule} longestRestMinutes={warning.longestRestMinutes} />
                ))}
                {removedFromRota.has(staffMember.id) && (
                  <Badge variant="secondary">{t('rota.removeRow.removedFromRota')}</Badge>
                )}
                {canRemoveFromRota(staffMember, { removedFromRota, weekEnded, shifts }) && (
                  <RemoveFromRotaButton rotaRef={rotaRef} staffMember={staffMember} />
                )}
              </div>
            </TableCell>
            {days.map((day) => {
              const unavailable = unavailableOn({ staffMemberId: staffMember.id, localDate: day.date });
              return (
                <TableCell
                  key={day.date}
                  className={cn(
                    'h-full align-top',
                    rotaDayCellClassName(day, unavailableDayCellClassName(unavailable)),
                  )}
                >
                  <div className="flex h-full min-w-24 flex-col items-start gap-1">
                    {unavailable && <UnavailableDayCue venueId={rotaRef.venueId} unavailable={unavailable} />}
                    {shiftsIn({ staffMemberId: staffMember.id, day: day.date }).map(({ shift, times }) => (
                      <div key={shift.id} className="flex flex-col items-start gap-1">
                        <EditShiftDialog rotaRef={rotaRef} shift={shift} times={times} />
                        <ShiftWarningBadges rotaRef={rotaRef} shift={shift} />
                        {shift.drafted && <Badge variant="outline">{t('rota.draft.draftedBadge')}</Badge>}
                        {shift.roleId !== staffMember.usualRole.id && (
                          <span className="text-xs font-medium">{shift.role}</span>
                        )}
                        {day.isClosed && <Badge variant="outline">{t('rota.venueClosed')}</Badge>}
                        {shift.noCloseTime && <Badge variant="destructive">{t('rota.noCloseTime')}</Badge>}
                        {shift.notFollowingClose && <WarningBadge label={t('rota.notFollowingClose')} />}
                        {shift.notes && (
                          <p className="text-xs whitespace-pre-line text-muted-foreground">{shift.notes}</p>
                        )}
                        {showResponses && (
                          <div className="flex flex-wrap items-center gap-1">
                            <ShiftResponseWithReason
                              response={shift.response}
                              started={shift.started}
                              declineReason={shift.declineReason}
                            />
                            {shift.changed && <Badge variant="secondary">{t('rota.changed')}</Badge>}
                          </div>
                        )}
                      </div>
                    ))}
                    {removedShiftsIn({ staffMemberId: staffMember.id, day: day.date }).map(({ shift, times }) => (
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
