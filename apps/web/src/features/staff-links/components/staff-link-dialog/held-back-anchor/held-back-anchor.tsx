import type { ComponentProps } from 'react';

export function HeldBackAnchor({ href, children, ...props }: ComponentProps<'a'>) {
  return (
    <a {...props} href={href} role={href ? undefined : 'link'} tabIndex={0} aria-disabled={!href}>
      {children}
    </a>
  );
}
