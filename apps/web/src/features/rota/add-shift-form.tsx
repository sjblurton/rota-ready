import { shiftFormSchema, shiftSchema, type ShiftRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FieldError, FieldGroup } from '@/components/ui/field';
import { departmentsQuery } from '@/features/departments/department-queries';
import { addShiftToRota, shiftsPath, useRotaWeek, type RotaRef } from '@/features/rota/rota-queries';
import { useCloseOfNewShiftDepartment } from '@/features/rota/shift-department-close';
import { ShiftFields } from '@/features/rota/shift-fields';
import { useShiftMutation } from '@/features/rota/shift-mutation';
import { apiPost } from '@/lib/api';

interface AddShiftFormProps {
  rotaRef: RotaRef;
}

export function AddShiftForm({ rotaRef }: AddShiftFormProps) {
  const { t } = useTranslation();
  const { shifts, staffMembers, timeZone } = useRotaWeek(rotaRef);
  const closeOfShiftDepartment = useCloseOfNewShiftDepartment(rotaRef, staffMembers);
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const queryClient = useQueryClient();
  const form = useForm({
    resolver: zodResolver(shiftFormSchema(closeOfShiftDepartment, shifts)),
    defaultValues: {
      staffMemberId: '',
      date: rotaRef.weekStart,
      startTime: '',
      endTime: '',
      untilClose: false,
      roleId: '',
      notes: '',
    },
  });
  const add = useShiftMutation({
    form,
    timeZone,
    send: (request) => apiPost(shiftsPath(rotaRef), request, shiftSchema),
    onSuccess: (shift) => {
      addShiftToRota(queryClient, rotaRef, shift);
      const otherDepartment = departments.find(
        ({ id }) => id === shift.departmentId && id !== rotaRef.departmentId,
      );
      if (otherDepartment) toast(t('rota.addShift.addedToDepartment', { department: otherDepartment.name }));
      form.setFocus('staffMemberId');
    },
  });

  function onSubmit(request: ShiftRequest) {
    add.mutate(request);
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit(onSubmit)}>
        <FieldGroup>
          <ShiftFields rotaRef={rotaRef} staffMembers={staffMembers} closeOfShiftDepartment={closeOfShiftDepartment} />
          <FieldError errors={[form.formState.errors.root]} />
        </FieldGroup>
        <Button type="submit" className="self-start" disabled={add.isPending}>
          {t('rota.addShift.submit')}
        </Button>
      </form>
    </FormProvider>
  );
}
