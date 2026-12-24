import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesByDepartment } from '@/features/departments/utils/roles-by-department/roles-by-department';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';

interface RoleTickListProps {
  venueId: string;
  isTicked: (roleId: string) => boolean;
  onTick: (roleId: string, isChecked: boolean) => void;
  invalid: boolean;
  describedBy: string;
  firstTickRef: Ref<HTMLButtonElement>;
}

export function RoleTickList({ venueId, isTicked, onTick, invalid, describedBy, firstTickRef }: RoleTickListProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const listedIds = new Set(departments.map((department) => department.id));
  const unlisted = roles.filter((role) => !listedIds.has(role.departmentId));
  const byDepartment = [
    ...rolesByDepartment(departments, roles).map((group) => ({
      key: group.department.id,
      heading: group.department.name,
      roles: group.roles,
    })),
    ...(unlisted.length > 0 ? [{ key: 'unlisted', heading: t('staff.roles.other'), roles: unlisted }] : []),
  ];
  const groups = departments.length > 1 ? byDepartment : [{ key: 'all', heading: null, roles }];
  const firstRoleId = groups.flatMap((group) => group.roles)[0]?.id;

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <FieldSet key={group.key} className="min-w-0 gap-0">
          {group.heading && <FieldLegend className="mb-1 font-semibold wrap-anywhere">{group.heading}</FieldLegend>}
          {group.roles.length === 0 && (
            <p className="text-sm text-muted-foreground">{t('staff.roles.noneInDepartment')}</p>
          )}
          {group.roles.map((role) => (
            <Field key={role.id} orientation="horizontal" className="gap-3">
              <Checkbox
                id={`${id}-${role.id}`}
                ref={role.id === firstRoleId ? firstTickRef : undefined}
                className="size-6 [&_span>svg]:size-4.5"
                checked={isTicked(role.id)}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onCheckedChange={(checked) => onTick(role.id, checked === true)}
              />
              <FieldLabel
                htmlFor={`${id}-${role.id}`}
                className="min-h-12 min-w-0 items-center text-base font-normal wrap-anywhere"
              >
                {role.name}
              </FieldLabel>
            </Field>
          ))}
        </FieldSet>
      ))}
    </div>
  );
}
