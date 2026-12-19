import type { Role } from '@rota-ready/shared';
import { Badge } from '@/shadcn/components/ui/badge';

type RoleBadgesProps = { label: string; roles: Role[] };

export function RoleBadges({ label, roles }: RoleBadgesProps) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {roles.map((role) => (
        <li key={role.id}>
          <Badge variant="secondary" className="h-auto text-sm">
            {role.name}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
