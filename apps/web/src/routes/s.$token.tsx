import { createFileRoute } from '@tanstack/react-router';
import { StaffLinkPage } from '@/features/staff-links/components/staff-link-page/staff-link-page';
import { StaffLinkPageError } from '@/features/staff-links/components/staff-link-page-error/staff-link-page-error';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

export const Route = createFileRoute('/s/$token')({
  loader: ({ context, params }) => context.queryClient.query(staffLinkPageQuery(params.token)),
  errorComponent: StaffLinkPageError,
  component: StaffLinkRoute,
});

function StaffLinkRoute() {
  const { token } = Route.useParams();
  return <StaffLinkPage token={token} />;
}
