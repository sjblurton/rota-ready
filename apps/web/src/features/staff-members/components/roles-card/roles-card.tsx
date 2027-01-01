import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/card/card';
import { CardAction } from '@/components/card-action/card-action';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesByDepartment } from '@/features/departments/utils/roles-by-department/roles-by-department';
import { ManageRolesDialog } from './manage-roles-dialog/manage-roles-dialog';
import { RoleBadges } from './role-badges/role-badges';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

export function RolesCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('roles.card.title')}</h2>
        </CardTitle>
        <CardAction>
          <ManageRolesDialog venueId={venueId} />
        </CardAction>
      </CardHeader>
      <CardContent>
        {roles.length === 0 && <p className="text-sm text-muted-foreground">{t('roles.card.empty')}</p>}
        {roles.length > 0 && departments.length > 1 && (
          <div className="flex flex-col gap-4">
            {rolesByDepartment(departments, roles).map(({ department, roles: departmentRoles }) => (
              <section key={department.id} className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">{department.name}</h3>
                {departmentRoles.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t('roles.card.emptyDepartment', { department: department.name })}
                  </p>
                ) : (
                  <RoleBadges
                    label={t('roles.card.inDepartment', { department: department.name })}
                    roles={departmentRoles}
                  />
                )}
              </section>
            ))}
          </div>
        )}
        {roles.length > 0 && departments.length <= 1 && <RoleBadges label={t('roles.card.title')} roles={roles} />}
      </CardContent>
    </Card>
  );
}
