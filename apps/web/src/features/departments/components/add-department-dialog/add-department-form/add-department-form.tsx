import { newDepartmentSchema, type Department } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/components/input/input';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useAddDepartment } from '@/features/departments/queries/department-mutations/department-mutations';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

type AddDepartmentFormProps = {
  venueId: string;
  departments: Department[];
  onDone: () => void;
};

export function AddDepartmentForm({ venueId, departments, onDone }: AddDepartmentFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const [onlyDepartment] = departments.length === 1 ? departments : [];
  const [first] = departments;
  const form = useForm({
    resolver: zodResolver(newDepartmentSchema),
    defaultValues: onlyDepartment
      ? { name: '', currentDepartmentName: '' }
      : { name: '', ...(first && { copyHoursFrom: first.id }) },
  });
  const add = useAddDepartment(venueId, { form, onSuccess: onDone });
  const formRef = useUnsavedChangesRef({ hasChanges: false, isSaving: add.isPending });
  const { errors } = form.formState;

  useFocusOnMount(form.setFocus, onlyDepartment ? 'currentDepartmentName' : 'name');

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => void form.handleSubmit((request) => add.mutate(request))(event)}
    >
      <DialogBody>
        <FieldGroup>
          {onlyDepartment && (
            <Field data-invalid={!!errors.currentDepartmentName}>
              <FieldLabel htmlFor={`${id}-current`}>
                {t('departments.add.splitting', { venueName: venue.name })}
              </FieldLabel>
              <Input
                id={`${id}-current`}
                placeholder={t('departments.add.currentNamePlaceholder')}
                aria-invalid={!!errors.currentDepartmentName}
                aria-describedby={`${id}-current-error`}
                {...form.register('currentDepartmentName')}
              />
              <FieldError id={`${id}-current-error`} errors={[errors.currentDepartmentName]} />
            </Field>
          )}
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor={`${id}-name`}>{t('departments.add.name')}</FieldLabel>
            <Input
              id={`${id}-name`}
              placeholder={t('departments.add.namePlaceholder')}
              aria-invalid={!!errors.name}
              aria-describedby={`${id}-name-error`}
              {...form.register('name')}
            />
            <FieldError id={`${id}-name-error`} errors={[errors.name]} />
            {onlyDepartment && <FieldDescription>{t('departments.add.copiesCurrentHours')}</FieldDescription>}
          </Field>
          {!onlyDepartment && (
            <Field>
              <FieldLabel htmlFor={`${id}-copy`}>{t('departments.add.copyHoursFrom')}</FieldLabel>
              <NativeSelect id={`${id}-copy`} look="full" {...form.register('copyHoursFrom')}>
                {departments.map((department) => (
                  <NativeSelectOption key={department.id} value={department.id}>
                    {department.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          )}
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <DialogCancel onClick={onDone}>{t('departments.add.cancel')}</DialogCancel>
        <Button type="submit" disabled={add.isPending}>
          {t('departments.add.submit')}
        </Button>
      </DialogFooter>
    </form>
  );
}
