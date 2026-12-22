import { useRef, useState } from 'react';
import { Popover, PopoverAnchor, PopoverContent } from '@/shadcn/components/ui/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shadcn/components/ui/tooltip';

type TruncatedTextProps = { text: string };

export function TruncatedText({ text }: TruncatedTextProps) {
  const lineRef = useRef<HTMLSpanElement>(null);
  const [hovering, setHovering] = useState(false);
  const [tapped, setTapped] = useState(false);

  function isCut() {
    const line = lineRef.current;
    return line !== null && line.scrollWidth > line.clientWidth;
  }

  function changeHovering(isNextHovering: boolean) {
    setHovering(isNextHovering && isCut());
  }

  function changeTapped(isNextTapped: boolean) {
    const line = lineRef.current;
    const hasItsOwnTap = line?.closest('button, a') !== null;
    const isTouch = matchMedia('(pointer: coarse)').matches;
    setTapped(isNextTapped && isCut() && isTouch && !hasItsOwnTap);
  }

  return (
    <Popover open={tapped} onOpenChange={changeTapped}>
      <TooltipProvider>
        <Tooltip open={hovering} onOpenChange={changeHovering}>
          <TooltipTrigger asChild>
            <PopoverAnchor asChild>
              <span
                ref={lineRef}
                role="presentation"
                onClick={() => changeTapped(!tapped)}
                className="block min-w-0 truncate"
              >
                {text}
              </span>
            </PopoverAnchor>
          </TooltipTrigger>
          <TooltipContent className="pointer-coarse:hidden">{text}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <PopoverContent className="w-auto max-w-xs p-2 text-sm wrap-anywhere">{text}</PopoverContent>
    </Popover>
  );
}
