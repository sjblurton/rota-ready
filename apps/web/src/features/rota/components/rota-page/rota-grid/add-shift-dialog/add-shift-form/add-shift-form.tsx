import { shiftFormSchema, shiftSchema, type ShiftRequest, type StaffMember } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogFooter } from '@/shadcn/components/ui/dialog';
import { FieldError, FieldGroup } from '@/shadcn/components/ui/field';
import {
  addShiftToRota,
  refetchRotaAfterShiftsChange,
  shiftsPath,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { useCloseOfNewShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { ShiftFields } from '@/features/rota/components/rota-page/rota-grid/shift-fields/shift-fields';
import { useShiftMutation } from '@/features/rota/components/rota-page/rota-grid/shift-mutation/shift-mutation';
import { shiftRoleChoices } from '@/features/rota/components/rota-page/rota-grid/shift-roles/shift-roles';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { apiPost } from '@/lib/api/api';

interface AddShiftFormProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  onDone: () => void;
}

export function AddShiftForm({ rotaRef, staffMember, day, onDone }: AddShiftFormProps) {
  const { t } = useTranslation();
  const { shifts, staffMembers, timeZone } = useRotaWeek(rotaRef);
  const closeOfShiftDepartment = useCloseOfNewShiftDepartment(rotaRef, staffMembers);
  const { data: venueRoles } = useSuspenseQuery(rolesQuery(rotaRef.venueId));
  const [firstChoice] = shiftRoleChoices(staffMember, venueRoles, rotaRef.departmentId);
  const queryClient = useQueryClient();
  const form = useForm({
    resolver: zodResolver(shiftFormSchema(closeOfShiftDepartment, shifts)),
    defaultValues: {
      staffMemberId: staffMember.id,
      date: day,
      startTime: '',
      endTime: '',
      untilClose: false,
      roleId: firstChoice?.id ?? '',
      notes: '',
    },
  });
  const add = useShiftMutation({
    form,
    timeZone,
    send: (request) => apiPost(shiftsPath(rotaRef), request, shiftSchema),
    onSuccess: (shift) => {
      addShiftToRota(queryClient, rotaRef, shift);
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
      onDone();
    },
  });

  function onSubmit(request: ShiftRequest) {
    add.mutate(request);
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
        <FieldGroup>
          <ShiftFields rotaRef={rotaRef} closeOfShiftDepartment={closeOfShiftDepartment} />
          <FieldError errors={[form.formState.errors.root]} />
        </FieldGroup>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t('rota.addShift.cancel')}
            </Button>
          </DialogClose>
          <Button type="submit" disabled={add.isPending}>
            {t('rota.addShift.submit')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
