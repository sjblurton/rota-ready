import {
  closedBy,
  closedDayOn,
  formatTime,
  shiftEndsAt,
  unavailableClashesOf,
  type UnavailableClash,
  unavailableOfStaffMember,
  wholeDaysOf,
  hasShiftStarted,
  isLocalDate,
  quarterHourTimes,
  untilCloseEndsAt,
  wallClockTimeSchema,
  zonedTimeToUtc,
  renameRoleSchema,
  roleSchema,
  rotaRowSchema,
  type RenameRole,
  type Role,
  type shiftFormSchema,
  type StaffMember,
  type StaffMemberRole,
  weekdaySchema,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { TriangleAlert } from 'lucide-react';
import { useId, useState, type ChangeEvent, type FormEvent } from 'react';
import { useController, useForm, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { EndTimeOptions } from '@/components/end-time-options/end-time-options';
import { Button } from '@/shadcn/components/ui/button';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shadcn/components/ui/dialog';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { Textarea } from '@/shadcn/components/ui/textarea';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useAddRow } from '@/features/rota/components/rota-page/add-row-mutation/add-row-mutation';
import { addRowToRota, rowsPath, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment, ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { shiftRoleChoices } from '@/features/rota/components/rota-page/rota-grid/shift-roles/shift-roles';
import { useUnavailableClashText } from '@/features/rota/components/rota-page/rota-grid/unavailable-clash-text/unavailable-clash-text';
import { useShowRoleError, type RoleNameForm } from '@/features/staff-members/queries/role-mutations/role-mutations';
import { addToRoles, rolesPath, rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { addRoleToStaffMember } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { unavailableDatesQuery } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { unavailableEveryWeekQuery } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { apiPost } from '@/lib/api/api';

interface ShiftFieldsProps {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
  currentRole?: StaffMemberRole;
}

const times = quarterHourTimes();
const NEW_ROLE = 'new-role';

export function ShiftFields({ rotaRef, closeOfShiftDepartment, currentRole }: ShiftFieldsProps) {
  const { venueId, departmentId } = rotaRef;
  const { t } = useTranslation();
  const id = useId();
  const { staffMembers } = useRotaWeek(rotaRef);
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(venueId));
  const { register, formState, control } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const { errors } = formState;
  const role = useController({ control, name: 'roleId' });
  const [addingRole, setAddingRole] = useState(false);
  const staffMemberId = useWatch({ control, name: 'staffMemberId' });
  const chosenStaffMember = staffMembers.find((staffMember) => staffMember.id === staffMemberId);
  const theirRoles = chosenStaffMember ? shiftRoleChoices(chosenStaffMember, venueRoles, departmentId) : [];
  const isTheShiftsOwnPerson = staffMemberId === formState.defaultValues?.staffMemberId;
  const roles =
    currentRole && isTheShiftsOwnPerson && !theirRoles.some(({ id: roleId }) => roleId === currentRole.id)
      ? [...theirRoles, currentRole]
      : theirRoles;
  const isOneOfTheirRoles = (roleId: string | null | undefined) => roles.some((choice) => choice.id === roleId);
  const hasNoRoleHere = chosenStaffMember !== undefined && roles.length === 0;
  const rolesToGive = chosenStaffMember
    ? venueRoles.filter((venueRole) => venueRole.departmentId === departmentId && !isOneOfTheirRoles(venueRole.id))
    : [];
  const give = useAddRow(rotaRef);

  function nameOf(choice: StaffMemberRole) {
    return choice.id === chosenStaffMember?.usualRole.id
      ? t('staff.rolePicker.usual', { name: choice.name })
      : choice.name;
  }

  function onRoleChange(event: ChangeEvent<HTMLSelectElement>) {
    const roleToGive = rolesToGive.find(({ id: roleId }) => roleId === event.target.value);
    if (event.target.value === NEW_ROLE) setAddingRole(true);
    else if (roleToGive) giveRole(roleToGive);
    else role.field.onChange(event);
  }

  function giveRole(roleToGive: Role) {
    give.mutate(
      { staffMemberId, newRole: { id: roleToGive.id, name: roleToGive.name } },
      { onSuccess: () => role.field.onChange(roleToGive.id) },
    );
  }

  function onRoleAdded(roleId: string) {
    setAddingRole(false);
    role.field.onChange(roleId);
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={!!errors.roleId} className="sm:col-span-2">
        <FieldLabel htmlFor={`${id}-role`}>{t('rota.shift.role')}</FieldLabel>
        <NativeSelect
          id={`${id}-role`}
          className="w-full"
          aria-invalid={!!errors.roleId}
          aria-describedby={hasNoRoleHere ? `${id}-role-description ${id}-role-error` : `${id}-role-error`}
          {...role.field}
          disabled={give.isPending}
          value={role.field.value ?? ''}
          onChange={onRoleChange}
        >
          {!isOneOfTheirRoles(role.field.value) && (
            <NativeSelectOption value="">{t('staff.rolePicker.placeholder')}</NativeSelectOption>
          )}
          {roles.map((choice) => (
            <NativeSelectOption key={choice.id} value={choice.id}>
              {nameOf(choice)}
            </NativeSelectOption>
          ))}
          {chosenStaffMember && rolesToGive.length > 0 && (
            <NativeSelectOptGroup label={t('rota.shift.giveRole', { name: chosenStaffMember.name })}>
              {rolesToGive.map((roleToGive) => (
                <NativeSelectOption key={roleToGive.id} value={roleToGive.id}>
                  {roleToGive.name}
                </NativeSelectOption>
              ))}
            </NativeSelectOptGroup>
          )}
          {chosenStaffMember && <NativeSelectOption value={NEW_ROLE}>{t('rota.shift.newRole')}</NativeSelectOption>}
        </NativeSelect>
        {hasNoRoleHere && (
          <NoRoleHereDescription
            id={`${id}-role-description`}
            rotaRef={rotaRef}
            staffMemberName={chosenStaffMember.name}
            canChooseOne={rolesToGive.length > 0}
          />
        )}
        <FieldError id={`${id}-role-error`} errors={[errors.roleId]} />
        {addingRole && chosenStaffMember && (
          <NewShiftRoleDialog
            rotaRef={rotaRef}
            staffMember={chosenStaffMember}
            onAdded={onRoleAdded}
            onCancel={() => setAddingRole(false)}
          />
        )}
      </Field>
      <ShiftStartField />
      <ShiftEndField closeOfShiftDepartment={closeOfShiftDepartment} />
      <Field data-invalid={!!errors.notes} className="sm:col-span-2">
        <FieldLabel htmlFor={`${id}-notes`}>{t('rota.shift.notes')}</FieldLabel>
        <Textarea
          id={`${id}-notes`}
          aria-invalid={!!errors.notes}
          aria-describedby={`${id}-notes-error`}
          {...register('notes')}
        />
        <FieldError id={`${id}-notes-error`} errors={[errors.notes]} />
      </Field>
      <ShiftNotices rotaRef={rotaRef} closeOfShiftDepartment={closeOfShiftDepartment} />
    </div>
  );
}

interface ShiftFormTimes {
  date: string;
  startTime: string;
  endTime: string;
  untilClose: boolean | undefined;
}

function isTime(time: string) {
  return wallClockTimeSchema.safeParse(time).success;
}

function shiftTimesOrWholeDay({ date, startTime, endTime, untilClose }: ShiftFormTimes, departmentClose: ShiftDepartmentClose) {
  const { timeZone } = departmentClose;
  const wholeDay = wholeDaysOf(date, date, timeZone);
  if (!isTime(startTime)) return wholeDay;
  const startsAt = zonedTimeToUtc(date, startTime, timeZone);
  if (untilClose) {
    const closesAt = untilCloseEndsAt(startsAt, departmentClose);
    return closesAt ? { startsAt, endsAt: closesAt } : wholeDay;
  }
  return isTime(endTime) ? { startsAt, endsAt: shiftEndsAt(date, startTime, endTime, timeZone) } : wholeDay;
}

function useUnavailableClashesOfShift(
  venueId: string,
  staffMemberId: string,
  times: ShiftFormTimes,
  departmentClose: ShiftDepartmentClose,
): UnavailableClash[] {
  const { data: dates } = useSuspenseQuery(unavailableDatesQuery(venueId));
  const { data: everyWeek } = useSuspenseQuery(unavailableEveryWeekQuery(venueId));
  if (!isLocalDate(times.date)) return [];
  return unavailableClashesOf(
    shiftTimesOrWholeDay(times, departmentClose),
    unavailableOfStaffMember(staffMemberId, { dates, everyWeek }),
    departmentClose.timeZone,
  );
}

function ShiftNotices({
  rotaRef,
  closeOfShiftDepartment,
}: {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
}) {
  const { t } = useTranslation();
  const clashText = useUnavailableClashText();
  const [openedAt] = useState(() => new Date());
  const { staffMembers } = useRotaWeek(rotaRef);
  const { control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [date, startTime, endTime, untilClose, staffMemberId, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'endTime', 'untilClose', 'staffMemberId', 'roleId'],
  });
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const unavailableClashes = useUnavailableClashesOfShift(
    rotaRef.venueId,
    staffMemberId,
    { date, startTime, endTime, untilClose },
    departmentClose,
  );
  const staffMemberName = staffMembers.find(({ id }) => id === staffMemberId)?.name;
  const usualWeekClosedNotice = (weekdays: string, department: string | null) =>
    department === null
      ? t('rota.shiftNotice.closedUsualWeek', { weekdays })
      : t('rota.shiftNotice.departmentClosedUsualWeek', { weekdays, department });
  const closedDay = isLocalDate(date) ? closedDayOn(date, departmentClose) : null;
  const started = hasShiftStarted({ date, startTime }, departmentClose.timeZone, openedAt);
  const notices = [
    closedDay?.closedBy === closedBy.usualWeek &&
      usualWeekClosedNotice(
        t(`rota.shiftNotice.weekdays.${weekdaySchema.parse(closedDay.weekday)}`),
        departmentClose.departmentNameIfSeveral,
      ),
    closedDay?.closedBy === closedBy.specialDay && t('rota.shiftNotice.closedSpecialDay'),
    started && t('rota.shiftNotice.started'),
    unavailableClashes.length > 0 &&
      !!staffMemberName &&
      t('rota.shiftNotice.unavailable', { name: staffMemberName, when: clashText(unavailableClashes) }),
  ].filter((notice) => notice !== false);
  if (notices.length === 0) return null;

  return (
    <ul className="flex flex-col gap-2 sm:col-span-2">
      {notices.map((notice) => (
        <li
          key={notice}
          className="flex items-start gap-2 rounded-md border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {notice}
        </li>
      ))}
    </ul>
  );
}

function ShiftEndField({ closeOfShiftDepartment }: { closeOfShiftDepartment: CloseOfShiftDepartment }) {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState, clearErrors } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const untilClose = useController({ control, name: 'untilClose' });
  const [date, startTime, staffMemberId, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'staffMemberId', 'roleId'],
  });
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const error = formState.errors.untilClose;
  const startsAt =
    isLocalDate(date) && wallClockTimeSchema.safeParse(startTime).success
      ? zonedTimeToUtc(date, startTime, departmentClose.timeZone)
      : null;
  const closesAt = startsAt && untilCloseEndsAt(startsAt, departmentClose);

  function onCheckedChange(checked: boolean | 'indeterminate') {
    clearErrors('root');
    clearErrors(['untilClose', 'endTime']);
    untilClose.field.onChange(checked === true);
  }

  return (
    <div className="flex flex-col gap-3">
      {untilClose.field.value ? (
        <Field data-invalid={!!error}>
          <FieldTitle>{t('rota.shift.endTime')}</FieldTitle>
          {closesAt && !error && (
            <FieldDescription>
              {t('rota.shift.endsAtClose', {
                time: formatTime(closesAt, { timeZone: departmentClose.timeZone }),
                closeDownMinutes: departmentClose.closeDownMinutes,
              })}
            </FieldDescription>
          )}
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      ) : (
        <ShiftEndTimeField />
      )}
      <Field orientation="horizontal">
        <Checkbox
          id={id}
          checked={untilClose.field.value ?? false}
          onCheckedChange={onCheckedChange}
          aria-invalid={!!error}
          aria-describedby={`${id}-error`}
        />
        <FieldLabel htmlFor={id} className="font-normal">
          {t('rota.shift.untilClose')}
        </FieldLabel>
      </Field>
    </div>
  );
}

function ShiftStartField() {
  const { t } = useTranslation();
  const id = useId();
  const { register, formState, clearErrors, getValues, setValue } =
    useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const error = formState.errors.startTime;

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    clearErrors('root');
    if (getValues('endTime') === event.target.value) setValue('endTime', '');
  }

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('rota.shift.startTime')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...register('startTime', { onChange })}
      >
        <NativeSelectOption value="">{t('rota.shift.chooseTime')}</NativeSelectOption>
        {times.map((time) => (
          <NativeSelectOption key={time} value={time}>
            {time}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}

function ShiftEndTimeField() {
  const { t } = useTranslation();
  const id = useId();
  const { control, clearErrors } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const startTime = useWatch({ control, name: 'startTime' });
  const endTime = useController({ control, name: 'endTime' });
  const error = endTime.fieldState.error;

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    clearErrors('root');
    endTime.field.onChange(event);
  }

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{t('rota.shift.endTime')}</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        aria-invalid={!!error}
        aria-describedby={`${id}-error`}
        {...endTime.field}
        onChange={onChange}
      >
        <NativeSelectOption value="">{t('rota.shift.chooseTime')}</NativeSelectOption>
        <EndTimeOptions startTime={startTime} />
      </NativeSelect>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}

interface NoRoleHereDescriptionProps {
  id: string;
  rotaRef: RotaRef;
  staffMemberName: string;
  canChooseOne: boolean;
}

function NoRoleHereDescription({ id, rotaRef, staffMemberName, canChooseOne }: NoRoleHereDescriptionProps) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const department = departments.find(({ id: candidateId }) => candidateId === rotaRef.departmentId);
  const noRole =
    departments.length > 1 && department
      ? t('rota.shift.noRoleInDepartment', { name: staffMemberName, department: department.name })
      : t('rota.shift.noRoleHere', { name: staffMemberName });

  return (
    <FieldDescription id={id}>
      {noRole} {canChooseOne ? t('rota.shift.chooseRoleToGive') : t('rota.shift.addRoleToGive')}
    </FieldDescription>
  );
}

interface NewShiftRoleDialogProps {
  rotaRef: RotaRef;
  staffMember: Pick<StaffMember, 'id' | 'name'>;
  onAdded: (roleId: string) => void;
  onCancel: () => void;
}

function NewShiftRoleDialog({ rotaRef, staffMember, onAdded, onCancel }: NewShiftRoleDialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const department = departments.find(({ id: departmentId }) => departmentId === rotaRef.departmentId);
  const form = useForm({ resolver: zodResolver(renameRoleSchema), defaultValues: { name: '' } });
  const { add, createdRole } = useAddNewShiftRole(rotaRef, staffMember.id, {
    form,
    onSuccess: (role) => onAdded(role.id),
  });
  const error = form.formState.errors.name;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.stopPropagation();
    void form.handleSubmit((request) => add.mutate(request))(event);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {departments.length > 1 && department
              ? t('rota.newShiftRole.titleInDepartment', { department: department.name })
              : t('rota.newShiftRole.title')}
          </DialogTitle>
          <DialogDescription>{t('rota.newShiftRole.description', { name: staffMember.name })}</DialogDescription>
        </DialogHeader>
        <form noValidate className="flex flex-col gap-6" onSubmit={onSubmit}>
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor={id}>{t('rota.newShiftRole.name')}</FieldLabel>
            <Input
              id={id}
              aria-invalid={!!error}
              aria-describedby={`${id}-error`}
              readOnly={!!createdRole}
              {...form.register('name')}
            />
            <FieldError id={`${id}-error`} errors={[error]} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancel}>
              {t('rota.newShiftRole.cancel')}
            </Button>
            <Button type="submit" disabled={add.isPending}>
              {t('rota.newShiftRole.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function useAddNewShiftRole(
  rotaRef: RotaRef,
  staffMemberId: string,
  { form, onSuccess }: { form: RoleNameForm; onSuccess: (role: Role) => void },
) {
  const queryClient = useQueryClient();
  const showError = useShowRoleError(form);
  const { venueId, departmentId } = rotaRef;
  const [createdRole, setCreatedRole] = useState<Role | null>(null);

  async function createRole(name: string) {
    const role = await apiPost(rolesPath(venueId), { name, departmentId }, roleSchema);
    addToRoles(queryClient, venueId, role);
    setCreatedRole(role);
    return role;
  }

  const add = useMutation({
    mutationFn: async ({ name }: RenameRole) => {
      const role = createdRole ?? (await createRole(name));
      await apiPost(rowsPath(rotaRef), { staffMemberId, roleId: role.id }, rotaRowSchema);
      return role;
    },
    onSuccess: (role) => {
      addRowToRota(queryClient, rotaRef, staffMemberId);
      addRoleToStaffMember(queryClient, venueId, staffMemberId, { id: role.id, name: role.name });
      onSuccess(role);
    },
    onError: showError,
  });
  return { add, createdRole };
}
