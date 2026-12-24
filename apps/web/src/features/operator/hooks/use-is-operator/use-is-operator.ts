import { useQuery } from '@tanstack/react-query';
import { operatorQuery } from '@/features/operator/queries/operator-query/operator-query';

export function useIsOperator(): boolean {
  const { isSuccess } = useQuery({ ...operatorQuery, retry: false });
  return isSuccess;
}
