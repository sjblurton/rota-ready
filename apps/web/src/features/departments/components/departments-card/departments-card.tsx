import { DEPARTMENT_LIMIT, renameDepartmentSchema, type Department } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/shadcn/components/ui/card';
import { Field, FieldError, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { AddDepartmentDialog } from './add-department-dialog/add-department-dialog';
import {
  useArchiveDepartment,
  useRenameDepartment,
} from '@/features/departments/queries/department-mutations/department-mutations';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

export function DepartmentsCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [editing, setEditing] = useState<DepartmentEdit | null>(null);
  const stopEditing = () => setEditing(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('departments.card.title')}</h2>
        </CardTitle>
        <CardAction>
          <AddDepartmentDialog venueId={venueId} />
        </CardAction>
      </CardHeader>
      {departments.length > 1 && (
        <CardContent className="flex flex-col gap-3">
          <ul aria-label={t('departments.card.title')} className="divide-y rounded-md border">
            {departments.map((department) => (
              <li key={department.id} className="px-3 py-2">
                <DepartmentRow
                  venueId={venueId}
                  department={department}
                  action={editing?.departmentId === department.id ? editing.action : null}
                  onEdit={(action) => setEditing({ departmentId: department.id, action })}
                  onDone={stopEditing}
                />
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            {t('departments.card.count', { count: departments.length, limit: DEPARTMENT_LIMIT })}
          </p>
        </CardContent>
      )}
    </Card>
  );
}

type DepartmentEdit = { departmentId: string; action: 'rename' | 'archive' };

function DepartmentRow({
  venueId,
  department,
  action,
  onEdit,
  onDone,
}: {
  venueId: string;
  department: Department;
  action: DepartmentEdit['action'] | null;
  onEdit: (action: DepartmentEdit['action']) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();

  if (action === 'rename') return <RenameDepartmentForm venueId={venueId} department={department} onDone={onDone} />;
  if (action === 'archive') {
    return <ArchiveDepartmentConfirmation venueId={venueId} department={department} onDone={onDone} />;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-medium break-words">{department.name}</span>
      <span className="flex gap-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('departments.rename.label', { name: department.name })}
          onClick={() => onEdit('rename')}
        >
          {t('departments.rename.button')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('departments.archive.label', { name: department.name })}
          onClick={() => onEdit('archive')}
        >
          {t('departments.archive.button')}
        </Button>
      </span>
    </div>
  );
}

function ArchiveDepartmentConfirmation({
  venueId,
  department,
  onDone,
}: {
  venueId: string;
  department: Department;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [refusal, setRefusal] = useState<Error | null>(null);
  const archive = useArchiveDepartment(venueId, department.id, { onSuccess: onDone, onRefused: setRefusal });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="font-medium">{t('departments.archive.title', { name: department.name })}</span>{' '}
        <span className="text-muted-foreground">{t('departments.archive.hint')}</span>
      </p>
      {refusal && (
        <p role="alert" className="text-sm text-destructive">
          {apiErrorMessage(t, refusal)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('departments.archive.cancel')}
        </Button>
        <Button type="button" variant="destructive" disabled={archive.isPending} onClick={() => archive.mutate()}>
          {t('departments.archive.submit')}
        </Button>
      </div>
    </div>
  );
}

function RenameDepartmentForm({
  venueId,
  department,
  onDone,
}: {
  venueId: string;
  department: Department;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({ resolver: zodResolver(renameDepartmentSchema), defaultValues: { name: department.name } });
  const rename = useRenameDepartment(venueId, department.id, { form, onSuccess: onDone });
  const error = form.formState.errors.name;

  useFocusOnMount(form.setFocus, 'name', { shouldSelect: true });

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => void form.handleSubmit((request) => rename.mutate(request))(event)}
    >
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{t('departments.rename.newName', { name: department.name })}</FieldLabel>
        <Input id={id} aria-invalid={!!error} aria-describedby={`${id}-error`} {...form.register('name')} />
        <FieldError id={`${id}-error`} errors={[error]} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('departments.rename.cancel')}
        </Button>
        <Button type="submit" disabled={rename.isPending}>
          {t('departments.rename.save')}
        </Button>
      </div>
    </form>
  );
}
