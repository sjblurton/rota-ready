import { DEPARTMENT_LIMIT } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HoldOpen } from '@/components/hold-open/hold-open';
import { useHoldOpen } from '@/lib/hold-open/hold-open';
import { Card } from '@/components/card/card';
import { CardAction } from '@/components/card-action/card-action';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import { AddDepartmentDialog } from '@/features/departments/components/add-department-dialog/add-department-dialog';
import { DepartmentRow, type DepartmentEditAction } from './department-row/department-row';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';

export function DepartmentsCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [editing, setEditing] = useState<DepartmentEdit | null>(null);
  const stopEditing = () => setEditing(null);
  const { isHeld, countHolds } = useHoldOpen();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('departments.card.title')}</h2>
        </CardTitle>
        <CardAction>
          <AddDepartmentDialog venueId={venueId} layout="card" />
        </CardAction>
      </CardHeader>
      {departments.length > 1 && (
        <CardContent layout="close-stack">
          <HoldOpen isHeld={isHeld} countHolds={countHolds}>
            <ul aria-label={t('departments.card.title')} className="divide-y rounded-md border">
              {departments.map((department) => (
                <li key={department.id} className="px-3 py-2">
                  <DepartmentRow
                    venueId={venueId}
                    department={department}
                    action={editing?.departmentId === department.id ? editing.action : null}
                    onEdit={(action) => setEditing({ departmentId: department.id, action })}
                    onDone={stopEditing}
                  />
                </li>
              ))}
            </ul>
          </HoldOpen>
          <p className="text-sm text-muted-foreground">
            {t('departments.card.count', { count: departments.length, limit: DEPARTMENT_LIMIT })}
          </p>
        </CardContent>
      )}
    </Card>
  );
}

type DepartmentEdit = { departmentId: string; action: DepartmentEditAction };
