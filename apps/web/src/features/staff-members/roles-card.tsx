import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ManageRolesDialog } from '@/features/staff-members/manage-roles-dialog';
import { rolesQuery } from '@/features/staff-members/role-queries';

export function RolesCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>
          <h2>{t('roles.card.title')}</h2>
        </CardTitle>
        <CardAction>
          <ManageRolesDialog venueId={venueId} />
        </CardAction>
      </CardHeader>
      <CardContent>
        {roles.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('roles.card.empty')}</p>
        ) : (
          <ul aria-label={t('roles.card.title')} className="flex flex-wrap gap-2">
            {roles.map((role) => (
              <li key={role.id}>
                <Badge variant="secondary" className="h-auto text-sm">
                  {role.name}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
