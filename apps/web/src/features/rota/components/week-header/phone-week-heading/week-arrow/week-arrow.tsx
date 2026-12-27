import { Link } from '@tanstack/react-router';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/shadcn/components/ui/button';

interface WeekArrowProps {
  venueId: string;
  weekStart: string;
  department: string | undefined;
  label: string;
  icon: LucideIcon;
}

export function WeekArrow({ venueId, weekStart, department, label, icon: Icon }: WeekArrowProps) {
  return (
    <Button variant="ghost" className="h-11 w-[min(--spacing(11),14vw)] shrink-0 px-0 text-muted-foreground" asChild>
      <Link
        to="/venues/$venueId/rota/$weekStart"
        params={{ venueId, weekStart }}
        search={department ? { department } : {}}
        aria-label={label}
      >
        <Icon aria-hidden="true" className="size-7" />
      </Link>
    </Button>
  );
}
