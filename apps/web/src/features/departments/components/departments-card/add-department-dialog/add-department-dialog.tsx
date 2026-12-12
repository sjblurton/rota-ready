import { DEPARTMENT_LIMIT, newDepartmentSchema, type Department } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useAddDepartment } from '@/features/departments/queries/department-mutations/department-mutations';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

export function AddDepartmentDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" disabled={departments.length >= DEPARTMENT_LIMIT}>
          {t('departments.add.button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('departments.add.title')}</DialogTitle>
          <DialogDescription>{t('departments.add.description')}</DialogDescription>
        </DialogHeader>
        <AddDepartmentForm venueId={venueId} departments={departments} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddDepartmentForm({
  venueId,
  departments,
  onDone,
}: {
  venueId: string;
  departments: Department[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [onlyDepartment] = departments.length === 1 ? departments : [];
  const [first] = departments;
  const form = useForm({
    resolver: zodResolver(newDepartmentSchema),
    defaultValues: onlyDepartment
      ? { name: '', currentDepartmentName: onlyDepartment.name }
      : { name: '', ...(first && { copyHoursFrom: first.id }) },
  });
  const add = useAddDepartment(venueId, { form, onSuccess: onDone });
  const { errors } = form.formState;

  useFocusOnMount(form.setFocus, onlyDepartment ? 'currentDepartmentName' : 'name', { shouldSelect: true });

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => void form.handleSubmit((request) => add.mutate(request))(event)}
    >
      <FieldGroup>
        {onlyDepartment && (
          <Field data-invalid={!!errors.currentDepartmentName}>
            <FieldLabel htmlFor={`${id}-current`}>{t('departments.add.splitting')}</FieldLabel>
            <Input
              id={`${id}-current`}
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
            <NativeSelect id={`${id}-copy`} className="w-full" {...form.register('copyHoursFrom')}>
              {departments.map((department) => (
                <NativeSelectOption key={department.id} value={department.id}>
                  {department.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t('departments.add.cancel')}
        </Button>
        <Button type="submit" disabled={add.isPending}>
          {t('departments.add.submit')}
        </Button>
      </DialogFooter>
    </form>
  );
}
