import { DEPARTMENT_LIMIT, renameDepartmentSchema, type Department } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { AddDepartmentDialog } from '@/features/departments/add-department-dialog';
import { useRenameDepartment } from '@/features/departments/department-mutations';
import { departmentsQuery } from '@/features/departments/department-queries';
import { useFocusOnMount } from '@/lib/use-focus-on-mount';

export function DepartmentsCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const stopRenaming = () => setRenamingId(null);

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
                {renamingId === department.id ? (
                  <RenameDepartmentForm venueId={venueId} department={department} onDone={stopRenaming} />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium break-words">{department.name}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={t('departments.rename.label', { name: department.name })}
                      onClick={() => setRenamingId(department.id)}
                    >
                      {t('departments.rename.button')}
                    </Button>
                  </div>
                )}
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
    <form noValidate className="flex flex-col gap-3" onSubmit={form.handleSubmit((request) => rename.mutate(request))}>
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
