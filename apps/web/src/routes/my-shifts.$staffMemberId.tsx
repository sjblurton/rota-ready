import { createFileRoute } from '@tanstack/react-router';
import { StaffAppPage } from '@/features/staff-links/components/staff-app-page/staff-app-page';
import { StaffLinkPageError } from '@/features/staff-links/components/staff-link-page-error/staff-link-page-error';
import {
  loadWholeRota,
  staffAppTokenQuery,
  staffLinkPageQuery,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { wholeRotaSearchSchema } from '@/features/staff-links/schemas/whole-rota-search-schema/whole-rota-search-schema';

export const Route = createFileRoute('/my-shifts/$staffMemberId')({
  validateSearch: wholeRotaSearchSchema,
  loaderDeps: ({ search }) => ({ isWholeRota: search.rota === true }),
  loader: async ({ context, params, deps }) => {
    const token = await context.queryClient.query(staffAppTokenQuery(params.staffMemberId));
    if (!token) {
      return;
    }
    const loading = deps.isWholeRota
      ? loadWholeRota(context.queryClient, token)
      : context.queryClient.query(staffLinkPageQuery(token));
    await loading.catch(() => undefined);
  },
  errorComponent: StaffLinkPageError,
  component: StaffAppRoute,
});

function StaffAppRoute() {
  const { staffMemberId } = Route.useParams();
  const { rota } = Route.useSearch();
  return <StaffAppPage staffMemberId={staffMemberId} isWholeRota={rota === true} />;
}
