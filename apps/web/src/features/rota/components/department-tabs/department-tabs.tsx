import { rotaStatus } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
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
  const navigate = useNavigate();
  const phone = usePhoneLayout();
  const { venueId, departmentId, weekStart } = rotaRef;
  const { data: departments } = useSuspenseQuery(
    refreshing ? refreshingDepartmentsQuery(venueId) : departmentsQuery(venueId),
  );
  const { data: statuses } = useSuspenseQuery(
    refreshing ? refreshingRotaStatusesQuery({ venueId, weekStart }) : rotaStatusesQuery({ venueId, weekStart }),
  );

  if (departments.length < 2) return children;

  if (phone) {
    return (
      <div className="flex flex-col gap-4">
        <NativeSelect
          className="w-full"
          aria-label={t('rota.departmentTabs')}
          value={departmentId}
          onChange={(event) =>
            void navigate({
              to: '/venues/$venueId/rota/$weekStart',
              params: { venueId, weekStart },
              search: { department: event.target.value },
            })
          }
        >
          {departments.map((department) => {
            const status = statuses.find((each) => each.departmentId === department.id)?.status ?? rotaStatus.draft;
            return (
              <NativeSelectOption key={department.id} value={department.id}>
                {t('rota.phone.departmentOption', { name: department.name, status: t(`rota.status.${status}`) })}
              </NativeSelectOption>
            );
          })}
        </NativeSelect>
        {children}
      </div>
    );
  }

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
