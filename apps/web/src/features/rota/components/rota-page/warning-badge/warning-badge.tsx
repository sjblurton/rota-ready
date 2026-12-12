import { TriangleAlert } from 'lucide-react';
import { Badge } from '@/shadcn/components/ui/badge';

export function WarningBadge({ label, describedBy }: { label: string; describedBy?: string | undefined }) {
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
