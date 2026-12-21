import { Badge } from '@/shadcn/components/ui/badge';

const variants = ['default', 'secondary', 'destructive', 'outline', 'ghost', 'link'] as const;

export default function BadgeSample() {
  return (
    <div className="flex flex-wrap gap-2">
      {variants.map((variant) => (
        <Badge key={variant} variant={variant}>
          {variant}
        </Badge>
      ))}
    </div>
  );
}
