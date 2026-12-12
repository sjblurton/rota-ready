import type { Role } from '@rota-ready/shared';
import { Badge } from '@/shadcn/components/ui/badge';

export function RoleBadges({ label, roles }: { label: string; roles: Role[] }) {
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
