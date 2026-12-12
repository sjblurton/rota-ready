import {
  mergeRoleSchema,
  moveRoleSchema,
  newRoleSchema,
  renameRoleSchema,
  ROLE_LIMIT,
  type Department,
  type Role,
} from '@rota-ready/shared';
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
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesByDepartment } from '@/features/departments/utils/roles-by-department/roles-by-department';
import {
  useAddRole,
  useArchiveRole,
  useMergeRole,
  useMoveRole,
  useRenameRole,
} from '@/features/staff-members/queries/role-mutations/role-mutations';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

export function ManageRolesDialog({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          {t('roles.manage.button')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('roles.manage.title')}</DialogTitle>
          <DialogDescription>{t('roles.manage.description')}</DialogDescription>
        </DialogHeader>
        <RoleList venueId={venueId} />
        <AddRoleForm venueId={venueId} />
        <p className="text-sm text-muted-foreground">
          {t('roles.manage.count', { count: roles.length, limit: ROLE_LIMIT })}
        </p>
      </DialogContent>
    </Dialog>
  );
}

type RoleEdit = { roleId: string; action: 'rename' | 'merge' | 'move' | 'archive' };

function RoleList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [editing, setEditing] = useState<RoleEdit | null>(null);
  const stopEditing = () => setEditing(null);

  if (roles.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('roles.card.empty')}</p>;
  }

  function roleRows(label: string, shown: Role[]) {
    return (
      <ul aria-label={label} className="divide-y rounded-md border">
        {shown.map((role) => (
          <li key={role.id} className="px-3 py-2">
            <RoleRow
              venueId={venueId}
              role={role}
              roles={roles}
              departments={departments}
              action={editing?.roleId === role.id ? editing.action : null}
              onEdit={(action) => setEditing({ roleId: role.id, action })}
              onDone={stopEditing}
            />
          </li>
        ))}
      </ul>
    );
  }

  if (departments.length < 2) return roleRows(t('roles.card.title'), roles);

  return (
    <div className="flex flex-col gap-4">
      {rolesByDepartment(departments, roles)
        .filter((group) => group.roles.length > 0)
        .map(({ department, roles: departmentRoles }) => (
          <section key={department.id} className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">{department.name}</h3>
            {roleRows(t('roles.card.inDepartment', { department: department.name }), departmentRoles)}
          </section>
        ))}
    </div>
  );
}

function RoleRow({
  venueId,
  role,
  roles,
  departments,
  action,
  onEdit,
  onDone,
}: {
  venueId: string;
  role: Role;
  roles: Role[];
  departments: Department[];
  action: RoleEdit['action'] | null;
  onEdit: (action: RoleEdit['action']) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();

  if (action === 'rename') return <RenameRoleForm venueId={venueId} role={role} onDone={onDone} />;
  if (action === 'merge') {
    return (
      <MergeRoleForm
        venueId={venueId}
        role={role}
        others={roles.filter((other) => other.id !== role.id && other.departmentId === role.departmentId)}
        onDone={onDone}
      />
    );
  }
  if (action === 'move') {
    return (
      <MoveRoleForm
        venueId={venueId}
        role={role}
        others={departments.filter((department) => department.id !== role.departmentId)}
        onDone={onDone}
      />
    );
  }
  if (action === 'archive') return <ArchiveRoleConfirmation venueId={venueId} role={role} onDone={onDone} />;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-medium break-words">{role.name}</span>
      <span className="flex gap-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('roles.manage.renameLabel', { name: role.name })}
          onClick={() => onEdit('rename')}
        >
          {t('roles.manage.rename')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!roles.some((other) => other.id !== role.id && other.departmentId === role.departmentId)}
          aria-label={t('roles.manage.mergeLabel', { name: role.name })}
          onClick={() => onEdit('merge')}
        >
          {t('roles.manage.merge')}
        </Button>
        {departments.length > 1 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={t('roles.manage.moveLabel', { name: role.name })}
            onClick={() => onEdit('move')}
          >
            {t('roles.manage.move')}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('roles.manage.archiveLabel', { name: role.name })}
          onClick={() => onEdit('archive')}
        >
          {t('roles.manage.archive')}
        </Button>
      </span>
    </div>
  );
}

interface RoleFormProps {
  venueId: string;
  role: Role;
  onDone: () => void;
}

function RenameRoleForm({ venueId, role, onDone }: RoleFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({ resolver: zodResolver(renameRoleSchema), defaultValues: { name: role.name } });
  const rename = useRenameRole(venueId, role.id, { form, onSuccess: onDone });
  const error = form.formState.errors.name;

  useFocusOnMount(form.setFocus, 'name', { shouldSelect: true });

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => void form.handleSubmit((request) => rename.mutate(request))(event)}
    >
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{t('roles.manage.newName', { name: role.name })}</FieldLabel>
        <Input id={id} aria-invalid={!!error} aria-describedby={`${id}-error`} {...form.register('name')} />
        <FieldError id={`${id}-error`} errors={[error]} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('roles.manage.cancel')}
        </Button>
        <Button type="submit" disabled={rename.isPending}>
          {t('roles.manage.save')}
        </Button>
      </div>
    </form>
  );
}

function MergeRoleForm({ venueId, role, others, onDone }: RoleFormProps & { others: Role[] }) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({ resolver: zodResolver(mergeRoleSchema), defaultValues: { intoRoleId: '' } });
  const merge = useMergeRole(venueId, role.id, { onSuccess: onDone });
  const error = form.formState.errors.intoRoleId;

  useFocusOnMount(form.setFocus, 'intoRoleId');

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => void form.handleSubmit((request) => merge.mutate(request))(event)}
    >
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{t('roles.manage.mergeInto', { name: role.name })}</FieldLabel>
        <NativeSelect
          id={id}
          className="w-full"
          aria-invalid={!!error}
          aria-describedby={`${id}-hint ${id}-error`}
          {...form.register('intoRoleId')}
        >
          <NativeSelectOption value="">{t('roles.manage.chooseRole')}</NativeSelectOption>
          {others.map((other) => (
            <NativeSelectOption key={other.id} value={other.id}>
              {other.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {t('roles.manage.mergeHint', { name: role.name })}
        </p>
        <FieldError id={`${id}-error`} errors={[error]} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('roles.manage.cancel')}
        </Button>
        <Button type="submit" disabled={merge.isPending}>
          {t('roles.manage.mergeSubmit')}
        </Button>
      </div>
    </form>
  );
}

function MoveRoleForm({ venueId, role, others, onDone }: RoleFormProps & { others: Department[] }) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({ resolver: zodResolver(moveRoleSchema), defaultValues: { departmentId: '' } });
  const move = useMoveRole(venueId, role.id, { onSuccess: onDone });
  const error = form.formState.errors.departmentId;

  useFocusOnMount(form.setFocus, 'departmentId');

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => void form.handleSubmit((request) => move.mutate(request))(event)}
    >
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{t('roles.manage.moveTo', { name: role.name })}</FieldLabel>
        <NativeSelect
          id={id}
          className="w-full"
          aria-invalid={!!error}
          aria-describedby={`${id}-hint ${id}-error`}
          {...form.register('departmentId')}
        >
          <NativeSelectOption value="">{t('roles.manage.chooseDepartment')}</NativeSelectOption>
          {others.map((department) => (
            <NativeSelectOption key={department.id} value={department.id}>
              {department.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {t('roles.manage.moveHint', { name: role.name })}
        </p>
        <FieldError id={`${id}-error`} errors={[error]} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('roles.manage.cancel')}
        </Button>
        <Button type="submit" disabled={move.isPending}>
          {t('roles.manage.moveSubmit')}
        </Button>
      </div>
    </form>
  );
}

function ArchiveRoleConfirmation({ venueId, role, onDone }: RoleFormProps) {
  const { t } = useTranslation();
  const [refusedAsUsualRole, setRefusedAsUsualRole] = useState(false);
  const archive = useArchiveRole(venueId, role.id, {
    onSuccess: onDone,
    onUsualRole: () => setRefusedAsUsualRole(true),
  });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="font-medium">{t('roles.manage.archiveTitle', { name: role.name })}</span>{' '}
        <span className="text-muted-foreground">{t('roles.manage.archiveHint')}</span>
      </p>
      {refusedAsUsualRole && (
        <p role="alert" className="text-sm text-destructive">
          {t('errors.roleIsUsualRole')}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('roles.manage.cancel')}
        </Button>
        <Button type="button" variant="destructive" disabled={archive.isPending} onClick={() => archive.mutate()}>
          {t('roles.manage.archiveSubmit')}
        </Button>
      </div>
    </div>
  );
}

function AddRoleForm({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const id = useId();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [firstDepartment] = departments;
  const picksDepartment = departments.length > 1;
  const form = useForm({
    resolver: zodResolver(newRoleSchema),
    defaultValues: picksDepartment && firstDepartment ? { name: '', departmentId: firstDepartment.id } : { name: '' },
  });
  const add = useAddRole(venueId, { form, onSuccess: () => form.resetField('name') });
  const error = form.formState.errors.name;
  const full = roles.length >= ROLE_LIMIT;

  return (
    <form
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(event) => void form.handleSubmit((request) => add.mutate(request))(event)}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        {picksDepartment && (
          <Field className="sm:w-48 sm:flex-none">
            <FieldLabel htmlFor={`${id}-department`}>{t('roles.manage.department')}</FieldLabel>
            <NativeSelect id={`${id}-department`} className="w-full" disabled={full} {...form.register('departmentId')}>
              {departments.map((department) => (
                <NativeSelectOption key={department.id} value={department.id}>
                  {department.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor={id}>{t('roles.manage.addLabel')}</FieldLabel>
          <div className="flex gap-2">
            <Input
              id={id}
              placeholder={t('roles.manage.addPlaceholder')}
              aria-invalid={!!error}
              aria-describedby={`${id}-error`}
              disabled={full}
              {...form.register('name')}
            />
            <Button type="submit" variant="outline" disabled={full || add.isPending}>
              {t('roles.manage.addSubmit')}
            </Button>
          </div>
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
      </div>
    </form>
  );
}
