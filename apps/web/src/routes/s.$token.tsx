import { createFileRoute } from '@tanstack/react-router';
import { StaffLinkPage } from '@/features/staff-links/components/staff-link-page/staff-link-page';
import { StaffLinkPageError } from '@/features/staff-links/components/staff-link-page-error/staff-link-page-error';
import {
  loadWholeRota,
  refreshHeldStaffLinkPage,
  staffLinkPageQuery,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { wholeRotaSearchSchema } from '@/features/staff-links/schemas/whole-rota-search-schema/whole-rota-search-schema';
import { rememberStaffAppToken } from '@/features/staff-links/utils/staff-app-token/staff-app-token';

export const Route = createFileRoute('/s/$token')({
  validateSearch: wholeRotaSearchSchema,
  loaderDeps: ({ search }) => ({ isWholeRota: search.rota === true }),
  loader: async ({ context, params, deps, location, cause }) => {
    if (cause === 'enter' && !deps.isWholeRota) {
      refreshHeldStaffLinkPage(context.queryClient, params.token);
    }
    const page = deps.isWholeRota
      ? await loadWholeRota(context.queryClient, {
          token: params.token,
          search: wholeRotaSearchSchema.parse(location.search),
        })
      : await context.queryClient.query(staffLinkPageQuery(params.token));
    rememberStaffAppToken({ staffMemberId: page.app.id, token: params.token });
  },
  errorComponent: StaffLinkPageError,
  component: StaffLinkRoute,
});

function StaffLinkRoute() {
  const { token } = Route.useParams();
  const search = Route.useSearch();
  return <StaffLinkPage token={token} search={search} />;
}
