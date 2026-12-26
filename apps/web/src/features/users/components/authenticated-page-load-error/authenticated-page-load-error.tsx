import type { ErrorComponentProps } from '@tanstack/react-router';
import { PageLoadError } from '@/components/page-load-error/page-load-error';
import { AuthenticatedLayout } from '@/features/users/components/authenticated-layout/authenticated-layout';

export function AuthenticatedPageLoadError({ error }: ErrorComponentProps) {
  return (
    <AuthenticatedLayout>
      <main className="mx-auto max-w-app p-6 sm:p-10">
        <PageLoadError error={error} headingAs="h1" />
      </main>
    </AuthenticatedLayout>
  );
}
