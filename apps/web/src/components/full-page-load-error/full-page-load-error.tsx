import type { ErrorComponentProps } from '@tanstack/react-router';
import { PageLoadError } from '@/components/page-load-error/page-load-error';

export function FullPageLoadError({ error }: ErrorComponentProps) {
  return (
    <main className="mx-auto max-w-xl p-6 sm:p-10">
      <PageLoadError error={error} headingAs="h1" />
    </main>
  );
}
