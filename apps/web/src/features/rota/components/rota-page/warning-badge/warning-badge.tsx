import { TriangleAlert } from 'lucide-react';
import { Badge } from '@/shadcn/components/ui/badge';

type WarningBadgeProps = { label: string; describedBy?: string | undefined };

export function WarningBadge({ label, describedBy }: WarningBadgeProps) {
  return (
    <Badge
      variant="outline"
      className="border-warning-border bg-warning text-warning-foreground"
      aria-describedby={describedBy}
    >
      <TriangleAlert aria-hidden="true" />
      {label}
    </Badge>
  );
}
