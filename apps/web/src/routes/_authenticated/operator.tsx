import { createFileRoute } from '@tanstack/react-router';
import { FullPageLoadError } from '@/components/full-page-load-error/full-page-load-error';
import { OperatorPage } from '@/features/operator/components/operator-page/operator-page';
import { errorGroupsQuery } from '@/features/operator/queries/error-queries/error-queries';
import { operatorQuery } from '@/features/operator/queries/operator-query/operator-query';

export const Route = createFileRoute('/_authenticated/operator')({
  loader: ({ context }) =>
    context.queryClient.query(operatorQuery).then(() => context.queryClient.query(errorGroupsQuery)),
  errorComponent: FullPageLoadError,
  component: OperatorPage,
});
