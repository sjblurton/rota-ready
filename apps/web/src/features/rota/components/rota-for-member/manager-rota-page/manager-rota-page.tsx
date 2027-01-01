import { apiErrorCode } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { refreshingDepartmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { ViewerRotaPage } from '@/features/rota/components/rota-for-member/manager-rota-page/viewer-rota-page/viewer-rota-page';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { hasErrorCode } from '@/lib/api/api';

interface ManagerRotaPageProps {
  rotaRef: RotaRef;
  thisWeekStart: string;
  today: string;
  children: ReactNode;
}

export function ManagerRotaPage({ rotaRef, thisWeekStart, today, children }: ManagerRotaPageProps) {
  const { data: departments, error } = useSuspenseQuery(refreshingDepartmentsQuery(rotaRef.venueId));
  if (hasErrorCode(error, apiErrorCode.not_found)) {
    return <Navigate to="/ask-the-owner" replace />;
  }
  if (departments.find(({ id }) => id === rotaRef.departmentId)?.canEdit) {
    return children;
  }
  return <ViewerRotaPage rotaRef={rotaRef} thisWeekStart={thisWeekStart} today={today} />;
}
