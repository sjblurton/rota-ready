import type { StaffMember } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogFooterLine } from '@/components/dialog-footer-line/dialog-footer-line';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose } from '@/shadcn/components/ui/dialog';
import { FieldGroup } from '@/shadcn/components/ui/field';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { PickedDaysContext } from '@/features/rota/components/rota-page/rota-grid/picked-days/picked-days';
import { KeepsItsHeight } from '@/features/rota/components/rota-page/rota-grid/keeps-its-height/keeps-its-height';
import { ShiftFields } from '@/features/rota/components/rota-page/rota-grid/shift-fields/shift-fields';
import { ShiftFormNotices } from '@/features/rota/components/rota-page/rota-grid/shift-form-notices/shift-form-notices';
import { ShiftRefusal } from '@/features/rota/components/rota-page/rota-grid/shift-refusal/shift-refusal';
import { AddShiftWarnings } from './add-shift-warnings/add-shift-warnings';
import { NoShiftsAdded } from './no-shifts-added/no-shifts-added';
import { RecentShiftTimes } from './recent-shift-times/recent-shift-times';
import { ShiftDayNotices } from './shift-day-notices/shift-day-notices';
import { ShiftDays } from './shift-days/shift-days';
import { UnconfirmedShiftDays } from './unconfirmed-shift-days/unconfirmed-shift-days';
import { useAddShiftForm } from './use-add-shift-form';

interface AddShiftFormProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  onDone: () => void;
}

export function AddShiftForm({ rotaRef, staffMember, day, onDone }: AddShiftFormProps) {
  const { t } = useTranslation();
  const {
    form,
    closeOfShiftDepartment,
    unsavedChangesRef,
    pickedDays,
    plan,
    isUntilClose,
    toggleDay,
    isSeveralDays,
    shiftsToAdd,
    canSubmit,
    isLocked,
    unconfirmedDays,
    sendAgain,
    failure,
    onSubmit,
    staffMemberName,
    departmentName,
    timeZone,
  } = useAddShiftForm({ rotaRef, staffMember, day, onDone });

  return (
    <PickedDaysContext value={pickedDays}>
      <FormProvider {...form}>
        <form
          ref={unsavedChangesRef}
          noValidate
          className="flex flex-col gap-6"
          onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
        >
          <DialogBody>
            <KeepsItsHeight>
              <fieldset className="min-w-0" disabled={isLocked}>
                <FieldGroup>
                  <RecentShiftTimes
                    rotaRef={rotaRef}
                    staffMember={staffMember}
                    closeOfShiftDepartment={closeOfShiftDepartment}
                  />
                  <ShiftFields
                    rotaRef={rotaRef}
                    closeOfShiftDepartment={closeOfShiftDepartment}
                    notices={
                      unconfirmedDays ? (
                        <UnconfirmedShiftDays days={unconfirmedDays} onSendAgain={sendAgain} />
                      ) : (
                        <>
                          {!isSeveralDays && (
                            <ShiftFormNotices rotaRef={rotaRef} closeOfShiftDepartment={closeOfShiftDepartment} />
                          )}
                          {failure && <NoShiftsAdded reason={failure} />}
                        </>
                      )
                    }
                  >
                    <ShiftDays days={plan} timeZone={timeZone} isUntilClose={isUntilClose} onToggle={toggleDay} />
                  </ShiftFields>
                  {form.formState.errors.root && <ShiftRefusal error={form.formState.errors.root} />}
                </FieldGroup>
              </fieldset>
            </KeepsItsHeight>
          </DialogBody>
          <DialogFooter pinned>
            <DialogFooterLine>
              {!unconfirmedDays &&
                (isSeveralDays ? (
                  <ShiftDayNotices
                    days={plan}
                    staffMemberName={staffMemberName}
                    departmentName={departmentName}
                    timeZone={timeZone}
                  />
                ) : (
                  <AddShiftWarnings rotaRef={rotaRef} closeOfShiftDepartment={closeOfShiftDepartment} />
                ))}
            </DialogFooterLine>
            <DialogClose asChild>
              <DialogCancel>{t('rota.addShift.cancel')}</DialogCancel>
            </DialogClose>
            <Button type="submit" disabled={!canSubmit}>
              {shiftsToAdd > 1 ? t('rota.addDays.submit', { count: shiftsToAdd }) : t('rota.addShift.submit')}
            </Button>
          </DialogFooter>
        </form>
      </FormProvider>
    </PickedDaysContext>
  );
}
