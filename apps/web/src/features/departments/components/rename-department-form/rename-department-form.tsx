import { renameDepartmentSchema, type Department } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/components/input/input';
import { useRenameDepartment } from '@/features/departments/queries/department-mutations/department-mutations';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

type RenameDepartmentFormProps = {
  venueId: string;
  department: Department;
  layout: 'row' | 'dialog';
  children?: ReactNode;
  onDone: () => void;
};

export function RenameDepartmentForm({ venueId, department, layout, children, onDone }: RenameDepartmentFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({ resolver: zodResolver(renameDepartmentSchema), defaultValues: { name: department.name } });
  const rename = useRenameDepartment({ venueId, departmentId: department.id }, { form, onSuccess: onDone });
  const formRef = useUnsavedChangesRef({ hasChanges: false, isSaving: rename.isPending });
  const error = form.formState.errors.name;
  const name = useWatch({ control: form.control, name: 'name' });
  const hasNothingToSave = layout === 'dialog' && name.trim() === department.name;
  const labels = {
    row: t('departments.rename.newName', { name: department.name }),
    dialog: t('departments.onPhone.name'),
  };

  useFocusOnMount(form.setFocus, 'name', { shouldSelect: true });

  const buttons = (
    <>
      {layout === 'row' && (
        <Button type="button" variant="outline" disabled={rename.isPending} onClick={onDone}>
          {t('departments.rename.cancel')}
        </Button>
      )}
      <Button type="submit" disabled={rename.isPending || hasNothingToSave}>
        {t('departments.rename.save')}
      </Button>
    </>
  );

  const fields = (
    <>
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{labels[layout]}</FieldLabel>
        <Input id={id} aria-invalid={!!error} aria-describedby={`${id}-error`} {...form.register('name')} />
        <FieldError id={`${id}-error`} errors={[error]} />
      </Field>
      {children}
    </>
  );

  return (
    <form
      ref={formRef}
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => void form.handleSubmit((request) => rename.mutate(request))(event)}
    >
      {layout === 'row' && (
        <>
          {fields}
          <div className="flex justify-end gap-2">{buttons}</div>
        </>
      )}
      {layout === 'dialog' && (
        <>
          <DialogBody>{fields}</DialogBody>
          <DialogFooter>{buttons}</DialogFooter>
        </>
      )}
    </form>
  );
}
