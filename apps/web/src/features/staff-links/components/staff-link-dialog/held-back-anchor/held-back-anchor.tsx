import type { ComponentProps } from 'react';

interface HeldBackAnchorProps extends ComponentProps<'a'> {
  isHeldBack: boolean;
}

export function HeldBackAnchor({ isHeldBack, href, children, ...props }: HeldBackAnchorProps) {
  return (
    <a
      {...props}
      href={isHeldBack ? undefined : href}
      role={isHeldBack ? 'link' : undefined}
      tabIndex={0}
      aria-disabled={isHeldBack}
      onClick={(event) => isHeldBack && event.preventDefault()}
    >
      {children}
    </a>
  );
}
