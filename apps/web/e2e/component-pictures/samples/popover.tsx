import { Button } from '@/shadcn/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/shadcn/components/ui/popover';

export default function PopoverSample() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="self-start">
          Open the popover
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start">
        <PopoverHeader>
          <PopoverTitle>A popover</PopoverTitle>
          <PopoverDescription>With a description.</PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  );
}
