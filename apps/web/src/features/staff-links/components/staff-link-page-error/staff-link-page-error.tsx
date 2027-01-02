import { apiErrorCode } from '@rota-ready/shared';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { PageLoadError } from '@/components/page-load-error/page-load-error';
import { InvalidStaffLink } from '@/features/staff-links/components/invalid-staff-link/invalid-staff-link';
import { hasErrorCode } from '@/lib/api/api';

export function StaffLinkPageError({ error }: ErrorComponentProps) {
  if (hasErrorCode(error, apiErrorCode.not_found)) {
    return <InvalidStaffLink />;
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <PageLoadError error={error} headingAs="h1" />
    </main>
  );
}
