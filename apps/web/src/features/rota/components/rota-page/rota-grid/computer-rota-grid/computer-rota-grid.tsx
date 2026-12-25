import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { Badge } from '@/shadcn/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { AddAnotherShiftDialog } from '../add-another-shift-dialog/add-another-shift-dialog';
import { useAddAnotherShift } from '../use-add-another-shift/use-add-another-shift';
import { canRemoveFromRota } from '../can-remove-from-rota/can-remove-from-rota';
import { AddShiftDialog } from '../add-shift-dialog/add-shift-dialog';
import { ComputerShift } from './computer-shift/computer-shift';
import { ComputerRemoveFromRotaButton } from './computer-remove-from-rota-button/computer-remove-from-rota-button';
import { StaffMemberPanel } from '../staff-member-panel/staff-member-panel';
import { StaffHours } from '../staff-hours/staff-hours';
import { WeeklyRestBadge } from '../weekly-rest-badge/weekly-rest-badge';
import { weeklyRestWarningsOf } from '../weekly-rest-warnings-of/weekly-rest-warnings-of';
import { RotaDayHead } from '../rota-day-head/rota-day-head';
import { rotaDayCellClassName } from '@/features/rota/components/rota-days/rota-days';
import { UnavailableDayCue } from '../unavailable-day-cue/unavailable-day-cue';
import { unavailableDayCellClassName } from '../unavailable-on-rota/unavailable-on-rota';
import { useRotaGridData } from '../use-rota-grid-data/use-rota-grid-data';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface ComputerRotaGridProps {
  rotaRef: RotaRef;
  today: string;
}

export function ComputerRotaGrid({ rotaRef, today }: ComputerRotaGridProps) {
  const { t } = useTranslation();
  const { another, addAnotherAfter, closeAnother } = useAddAnotherShift(rotaRef);
  const {
    showResponses,
    days,
    weekEnded,
    unavailableOn,
    shiftsIn,
    removedShiftsIn,
    removedFromRota,
    rows,
    shifts,
    restWarnings,
    hours,
  } = useRotaGridData({ rotaRef, today });

  return (
    <>
      <Table aria-label={t('rota.title')} tabIndex={-1} className="h-px min-w-224 table-fixed">
        <colgroup>
          <col className="w-32 xl:w-48" />
          <col span={days.length} />
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead>{t('rota.staffMember')}</TableHead>
            {days.map((day) => (
              <RotaDayHead key={day.date} day={day} />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((staffMember) => (
            <TableRow key={staffMember.id} className="h-full">
              <TableCell className="align-top whitespace-normal">
                <div className="flex flex-col items-start gap-1">
                  <span
                    className={
                      removedFromRota.has(staffMember.id)
                        ? 'font-medium wrap-anywhere text-muted-foreground line-through'
                        : 'font-medium wrap-anywhere'
                    }
                  >
                    <StaffMemberPanel
                      rotaRef={rotaRef}
                      staffMember={staffMember}
                      isRemoved={removedFromRota.has(staffMember.id)}
                      canRemove={canRemoveFromRota(staffMember, { removedFromRota, weekEnded, shifts })}
                    />
                  </span>
                  <span className="text-xs text-muted-foreground">{staffMember.usualRole.name}</span>
                  <StaffHours hours={hours.find(({ staffMemberId }) => staffMemberId === staffMember.id)} />
                  {weeklyRestWarningsOf(restWarnings, staffMember.id).map((warning) => (
                    <WeeklyRestBadge key={warning.rule} longestRestMinutes={warning.longestRestMinutes} />
                  ))}
                  {removedFromRota.has(staffMember.id) && (
                    <Badge variant="secondary" className="h-auto min-h-5 py-px whitespace-normal">
                      {t('rota.removeRow.removedFromRota')}
                    </Badge>
                  )}
                  {canRemoveFromRota(staffMember, { removedFromRota, weekEnded, shifts }) && (
                    <ComputerRemoveFromRotaButton rotaRef={rotaRef} staffMember={staffMember} />
                  )}
                </div>
              </TableCell>
              {days.map((day) => {
                const unavailable = unavailableOn({ staffMemberId: staffMember.id, localDate: day.date });
                return (
                  <TableCell
                    key={day.date}
                    className={cn(
                      'h-full align-top wrap-anywhere whitespace-normal',
                      rotaDayCellClassName(day, unavailableDayCellClassName(unavailable)),
                    )}
                  >
                    <div className="flex h-full flex-col items-start gap-1">
                      {unavailable && <UnavailableDayCue venueId={rotaRef.venueId} unavailable={unavailable} />}
                      {shiftsIn({ staffMemberId: staffMember.id, day: day.date }).map(({ shift, times }) => (
                        <ComputerShift
                          key={shift.id}
                          rotaRef={rotaRef}
                          shift={shift}
                          times={times}
                          usualRoleId={staffMember.usualRole.id}
                          isClosed={day.isClosed}
                          showResponses={showResponses}
                          onAddAnother={addAnotherAfter}
                        />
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
      <AddAnotherShiftDialog rotaRef={rotaRef} target={another} onClose={closeAnother} />
    </>
  );
}
