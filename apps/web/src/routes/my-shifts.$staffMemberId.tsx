import { createFileRoute } from '@tanstack/react-router';
import { StaffAppPage } from '@/features/staff-links/components/staff-app-page/staff-app-page';
import { StaffLinkPageError } from '@/features/staff-links/components/staff-link-page-error/staff-link-page-error';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { staffAppToken } from '@/features/staff-links/utils/staff-app-token/staff-app-token';

export const Route = createFileRoute('/my-shifts/$staffMemberId')({
  loader: async ({ context, params }) => {
    const token = staffAppToken(params.staffMemberId);
    if (token) {
      await context.queryClient.query(staffLinkPageQuery(token));
    }
    return { token };
  },
  errorComponent: StaffLinkPageError,
  component: StaffAppRoute,
});

function StaffAppRoute() {
  const { token } = Route.useLoaderData();
  return <StaffAppPage token={token} />;
}
