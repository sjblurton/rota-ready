import { rotaStatus } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shadcn/components/ui/tabs';
import {
  departmentsQuery,
  refreshingDepartmentsQuery,
} from '@/features/departments/queries/department-queries/department-queries';
import {
  refreshingRotaStatusesQuery,
  rotaStatusesQuery,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { RotaStatusBadge } from '@/features/rota/components/rota-status-badge/rota-status-badge';

interface DepartmentTabsProps {
  rotaRef: RotaRef;
  refreshing?: boolean;
  children: ReactNode;
}

export function DepartmentTabs({ rotaRef, refreshing = false, children }: DepartmentTabsProps) {
  const { t } = useTranslation();
  const { venueId, departmentId, weekStart } = rotaRef;
  const { data: departments } = useSuspenseQuery(
    refreshing ? refreshingDepartmentsQuery(venueId) : departmentsQuery(venueId),
  );
  const { data: statuses } = useSuspenseQuery(
    refreshing ? refreshingRotaStatusesQuery({ venueId, weekStart }) : rotaStatusesQuery({ venueId, weekStart }),
  );

  if (departments.length < 2) return children;

  return (
    <Tabs value={departmentId} activationMode="manual">
      <TabsList aria-label={t('rota.departmentTabs')} className="h-auto flex-wrap">
        {departments.map((department) => {
          const status = statuses.find((each) => each.departmentId === department.id)?.status ?? rotaStatus.draft;
          return (
            <TabsTrigger key={department.id} value={department.id} asChild>
              <Link
                to="/venues/$venueId/rota/$weekStart"
                params={{ venueId, weekStart }}
                search={{ department: department.id }}
              >
                {department.name}
                <RotaStatusBadge status={status} />
              </Link>
            </TabsTrigger>
          );
        })}
      </TabsList>
      <TabsContent value={departmentId} className="flex flex-col gap-4">
        {children}
      </TabsContent>
    </Tabs>
  );
}
