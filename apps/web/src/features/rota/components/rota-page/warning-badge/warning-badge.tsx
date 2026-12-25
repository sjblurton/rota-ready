import { TriangleAlert } from 'lucide-react';
import { Badge } from '@/shadcn/components/ui/badge';

type WarningBadgeProps = { label: string; describedBy?: string | undefined };

export function WarningBadge({ label, describedBy }: WarningBadgeProps) {
  return (
    <Badge
      variant="outline"
      className="h-auto min-h-5 rounded-xl py-px border-warning-border bg-warning whitespace-normal text-warning-foreground [&>svg]:shrink-0"
      aria-describedby={describedBy}
    >
      <TriangleAlert aria-hidden="true" />
      {label}
    </Badge>
  );
}
