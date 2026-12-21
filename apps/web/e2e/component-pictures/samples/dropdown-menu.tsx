import { EllipsisIcon } from 'lucide-react';
import { Button } from '@/shadcn/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shadcn/components/ui/dropdown-menu';

export default function DropdownMenuSample() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="lg" className="h-11 min-w-28 self-start text-base">
          <EllipsisIcon aria-hidden="true" />
          More
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        <DropdownMenuItem className="min-h-11 text-base">Draft with AI</DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 text-base">Add a row</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
