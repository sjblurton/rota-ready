import { mergeRoleSchema, newRoleSchema, renameRoleSchema, ROLE_LIMIT, type Role } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useAddRole, useArchiveRole, useMergeRole, useRenameRole } from '@/features/staff-members/role-mutations';
import { rolesQuery } from '@/features/staff-members/role-queries';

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

type RoleEdit = { roleId: string; action: 'rename' | 'merge' | 'archive' };

function RoleList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const [editing, setEditing] = useState<RoleEdit | null>(null);
  const stopEditing = () => setEditing(null);

  if (roles.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('roles.card.empty')}</p>;
  }

  return (
    <ul aria-label={t('roles.card.title')} className="divide-y rounded-md border">
      {roles.map((role) => {
        const action = editing?.roleId === role.id ? editing.action : null;
        return (
          <li key={role.id} className="px-3 py-2">
            {action === 'rename' ? (
              <RenameRoleForm venueId={venueId} role={role} onDone={stopEditing} />
            ) : action === 'merge' ? (
              <MergeRoleForm
                venueId={venueId}
                role={role}
                others={roles.filter((other) => other.id !== role.id)}
                onDone={stopEditing}
              />
            ) : action === 'archive' ? (
              <ArchiveRoleConfirmation venueId={venueId} role={role} onDone={stopEditing} />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium break-words">{role.name}</span>
                <span className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={t('roles.manage.renameLabel', { name: role.name })}
                    onClick={() => setEditing({ roleId: role.id, action: 'rename' })}
                  >
                    {t('roles.manage.rename')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={roles.length < 2}
                    aria-label={t('roles.manage.mergeLabel', { name: role.name })}
                    onClick={() => setEditing({ roleId: role.id, action: 'merge' })}
                  >
                    {t('roles.manage.merge')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={t('roles.manage.archiveLabel', { name: role.name })}
                    onClick={() => setEditing({ roleId: role.id, action: 'archive' })}
                  >
                    {t('roles.manage.archive')}
                  </Button>
                </span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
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
  const { setFocus } = form;

  useEffect(() => setFocus('name', { shouldSelect: true }), [setFocus]);

  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={form.handleSubmit((request) => rename.mutate(request))}>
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
  const { setFocus } = form;

  useEffect(() => setFocus('intoRoleId'), [setFocus]);

  return (
    <form noValidate className="flex flex-col gap-3" onSubmit={form.handleSubmit((request) => merge.mutate(request))}>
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
  const form = useForm({ resolver: zodResolver(newRoleSchema), defaultValues: { name: '' } });
  const add = useAddRole(venueId, { form, onSuccess: () => form.reset() });
  const error = form.formState.errors.name;
  const full = roles.length >= ROLE_LIMIT;

  return (
    <form noValidate className="flex flex-col gap-2" onSubmit={form.handleSubmit((request) => add.mutate(request))}>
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
    </form>
  );
}
