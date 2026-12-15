import { createFileRoute } from '@tanstack/react-router';
import { FullPageLoadError } from '@/components/full-page-load-error/full-page-load-error';
import { OperatorPage } from '@/features/operator/components/operator-page/operator-page';
import { errorGroupsQuery } from '@/features/operator/queries/error-queries/error-queries';
import { usageQuery } from '@/features/operator/queries/usage-queries/usage-queries';
import { operatorVenuesQuery } from '@/features/operator/queries/venue-queries/venue-queries';
import { operatorQuery } from '@/features/operator/queries/operator-query/operator-query';

export const Route = createFileRoute('/_authenticated/operator')({
  loader: ({ context }) =>
    context.queryClient
      .query(operatorQuery)
      .then(() =>
        Promise.all([
          context.queryClient.query(errorGroupsQuery(null)),
          context.queryClient.query(usageQuery(null)),
          context.queryClient.query(operatorVenuesQuery),
        ]),
      ),
  errorComponent: FullPageLoadError,
  component: OperatorPage,
});
