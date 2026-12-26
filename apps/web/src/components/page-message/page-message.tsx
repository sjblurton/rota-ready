import type { ReactNode } from 'react';

export type PageMessageHeading = 'h1' | 'h2';

type PageMessageProps = {
  title: string;
  description: string;
  headingAs: PageMessageHeading;
  children?: ReactNode;
};

export function PageMessage({ title, description, headingAs: Heading, children }: PageMessageProps) {
  return (
    <div className="flex flex-col items-start gap-2">
      <div role="alert" className="flex flex-col gap-2">
        <Heading tabIndex={-1} data-page-message-heading className="text-xl font-semibold">
          {title}
        </Heading>
        <p className="text-base text-muted-foreground">{description}</p>
      </div>
      {children && <div className="mt-2 flex flex-wrap gap-2 *:max-lg:h-11 *:max-lg:text-base">{children}</div>}
    </div>
  );
}
