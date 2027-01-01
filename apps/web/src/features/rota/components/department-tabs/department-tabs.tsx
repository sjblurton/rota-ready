import { rotaStatus, type Rota } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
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
import { PhoneDepartmentLine } from './phone-department-line/phone-department-line';
import { RotaStatusBadge } from '@/features/rota/components/rota-status-badge/rota-status-badge';

interface DepartmentTabsProps {
  rotaRef: RotaRef;
  status: Rota['status'];
  refreshing?: boolean;
  archivedName?: string | undefined;
  children: ReactNode;
}

export function DepartmentTabs({ rotaRef, status, refreshing = false, archivedName, children }: DepartmentTabsProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isPhone = usePhoneLayout();
  const { venueId, departmentId, weekStart } = rotaRef;
  const requestedDepartment = useRouterState({ select: ({ location }) => location.search.department });
  const { data: listed } = useSuspenseQuery(
    refreshing ? refreshingDepartmentsQuery(venueId) : departmentsQuery(venueId),
  );
  const { data: statuses } = useSuspenseQuery(
    refreshing ? refreshingRotaStatusesQuery({ venueId, weekStart }) : rotaStatusesQuery({ venueId, weekStart }),
  );

  const archived =
    archivedName && listed.every(({ id }) => id !== departmentId) ? [{ id: departmentId, name: archivedName }] : [];
  const departments = [...archived, ...listed];

  if (departments.every(({ id }) => id === departmentId)) {
    return (
      <div className="flex flex-col gap-4 max-lg:gap-2">
        {isPhone && <PhoneDepartmentLine rotaRef={rotaRef} status={status} />}
        {children}
      </div>
    );
  }
  const chosenId = departments.some(({ id }) => id === requestedDepartment)
    ? String(requestedDepartment)
    : departmentId;
  const statusOf = (id: string) =>
    archived.some((each) => each.id === id)
      ? status
      : (statuses.find((each) => each.departmentId === id)?.status ?? rotaStatus.draft);

  return (
    <Tabs value={departmentId} activationMode="manual">
      {isPhone ? (
        <PhoneDepartmentLine rotaRef={rotaRef} status={statusOf(chosenId)}>
          <NativeSelect
            look="fits-chosen"
            aria-label={t('rota.departmentTabs')}
            value={chosenId}
            onChange={(event) =>
              void navigate({
                to: '/venues/$venueId/rota/$weekStart',
                params: { venueId, weekStart },
                search: { department: event.target.value },
              })
            }
          >
            {departments.every(({ id }) => id !== chosenId) && (
              <NativeSelectOption value={chosenId} disabled>
                {t('rota.chooseDepartment')}
              </NativeSelectOption>
            )}
            {departments.map((department) => (
              <NativeSelectOption key={department.id} value={department.id}>
                {department.id === chosenId
                  ? department.name
                  : t('rota.phone.departmentOption', {
                      name: department.name,
                      status: t(`rota.status.${statusOf(department.id)}`),
                    })}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </PhoneDepartmentLine>
      ) : (
        <TabsList aria-label={t('rota.departmentTabs')} className="h-auto flex-wrap">
          {departments.map((department) => {
            const status = statusOf(department.id);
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
      )}
      <TabsContent value={departmentId} className="flex flex-col gap-4 max-lg:gap-2">
        {children}
      </TabsContent>
    </Tabs>
  );
}
