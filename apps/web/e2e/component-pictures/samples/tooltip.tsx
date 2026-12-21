import { Button } from '@/shadcn/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shadcn/components/ui/tooltip';

export default function TooltipSample() {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="outline" className="self-start">
            Hover for the tooltip
          </Button>
        </TooltipTrigger>
        <TooltipContent>A tooltip</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
