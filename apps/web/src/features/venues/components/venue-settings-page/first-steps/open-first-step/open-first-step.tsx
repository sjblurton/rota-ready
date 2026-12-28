import { Link } from '@tanstack/react-router';
import type { MouseEvent, ReactNode } from 'react';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Button } from '@/shadcn/components/ui/button';
import type { FirstStepKey } from '../use-first-steps';

type OpenFirstStepProps = {
  venueId: string;
  step: FirstStepKey;
  look: 'row' | 'next';
  onOpenDialog: (step: FirstStepKey, event: MouseEvent<HTMLElement>) => void;
  children: ReactNode;
};

const looks = {
  row: {
    Component: Button,
    props: {
      variant: 'ghost',
      className: 'h-auto min-h-12 w-full justify-start gap-3 px-1 text-left text-base font-normal whitespace-normal',
    },
  },
  next: { Component: FullSizeButton, props: { className: 'w-full' } },
} as const;

export function OpenFirstStep({ venueId, step, look, onOpenDialog, children }: OpenFirstStepProps) {
  const { Component, props } = looks[look];

  if (step === 'staff') {
    return (
      <Component {...props} asChild>
        <Link to="/venues/$venueId/staff" params={{ venueId }}>
          {children}
        </Link>
      </Component>
    );
  }
  if (step === 'week') {
    return (
      <Component {...props} asChild>
        <Link to="/venues/$venueId/rota" params={{ venueId }}>
          {children}
        </Link>
      </Component>
    );
  }
  return (
    <Component {...props} onClick={(event) => onOpenDialog(step, event)}>
      {children}
    </Component>
  );
}
