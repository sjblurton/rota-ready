import { PlusIcon } from 'lucide-react';
import { Button } from '@/shadcn/components/ui/button';

const variants = ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] as const;
const sizes = ['xs', 'sm', 'default', 'lg'] as const;

export default function ButtonSample() {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {variants.map((variant) => (
          <Button key={variant} variant={variant}>
            {variant}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {sizes.map((size) => (
          <Button key={size} size={size}>
            {size}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled>Disabled</Button>
        <Button>
          <PlusIcon data-icon="inline-start" />
          With an icon
        </Button>
        <Button size="icon" aria-label="Add">
          <PlusIcon />
        </Button>
      </div>
    </>
  );
}
