import { Link } from '@tanstack/react-router';
import { Button } from '@/shadcn/components/ui/button';

interface WeekLinkProps {
  venueId: string;
  weekStart: string;
  department: string | undefined;
  children: string;
}

export function WeekLink({ venueId, weekStart, department, children }: WeekLinkProps) {
  return (
    <Button variant="outline" size="sm" asChild>
      <Link
        to="/venues/$venueId/rota/$weekStart"
        params={{ venueId, weekStart }}
        search={department ? { department } : {}}
      >
        {children}
      </Link>
    </Button>
  );
}
