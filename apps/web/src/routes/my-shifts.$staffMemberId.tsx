import { createFileRoute } from '@tanstack/react-router';
import { StaffAppPage } from '@/features/staff-links/components/staff-app-page/staff-app-page';
import { StaffLinkPageError } from '@/features/staff-links/components/staff-link-page-error/staff-link-page-error';
import {
  staffAppTokenQuery,
  staffLinkPageQuery,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

export const Route = createFileRoute('/my-shifts/$staffMemberId')({
  loader: async ({ context, params }) => {
    const token = await context.queryClient.query(staffAppTokenQuery(params.staffMemberId));
    if (token) {
      await context.queryClient.query(staffLinkPageQuery(token)).catch(() => undefined);
    }
  },
  errorComponent: StaffLinkPageError,
  component: StaffAppRoute,
});

function StaffAppRoute() {
  const { staffMemberId } = Route.useParams();
  return <StaffAppPage staffMemberId={staffMemberId} />;
}
