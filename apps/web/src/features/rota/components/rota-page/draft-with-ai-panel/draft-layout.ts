import type { ComponentProps, ReactNode, Ref } from 'react';

export interface DraftLayoutProps {
  ref: Ref<HTMLDivElement>;
  onSubmit: NonNullable<ComponentProps<'form'>['onSubmit']>;
  instructions: ReactNode;
  draftButton: ReactNode;
  stopButton: ReactNode;
  results: ReactNode;
  children?: ReactNode;
}
