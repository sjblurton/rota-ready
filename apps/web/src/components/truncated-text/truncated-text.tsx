import { useRef, useState } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shadcn/components/ui/tooltip';

type TruncatedTextProps = { text: string };

export function TruncatedText({ text }: TruncatedTextProps) {
  const lineRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);

  function changeOpen(isNextOpen: boolean) {
    const line = lineRef.current;
    const isCut = line !== null && line.scrollWidth > line.clientWidth;
    setOpen(isNextOpen && isCut);
  }

  return (
    <TooltipProvider>
      <Tooltip open={open} onOpenChange={changeOpen}>
        <TooltipTrigger asChild>
          <span ref={lineRef} className="block min-w-0 truncate">
            {text}
          </span>
        </TooltipTrigger>
        <TooltipContent className="pointer-coarse:hidden">{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
