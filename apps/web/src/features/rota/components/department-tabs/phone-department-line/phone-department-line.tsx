import type { Rota } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { CompareDialog } from '@/features/rota/components/compare-dialog/compare-dialog';
import { IgnoreClicksWhileLeaving } from '@/features/rota/components/ignore-clicks-while-leaving/ignore-clicks-while-leaving';
import { RotaStatusBadge } from '@/features/rota/components/rota-status-badge/rota-status-badge';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface PhoneDepartmentLineProps {
  rotaRef: RotaRef;
  status: Rota['status'];
  children?: ReactNode;
}

export function PhoneDepartmentLine({ rotaRef, status, children }: PhoneDepartmentLineProps) {
  return (
    <div className="flex min-h-9 min-w-0 items-center justify-center gap-2.5">
      {children}
      <span className="flex shrink-0">
        <RotaStatusBadge status={status} />
      </span>
      <IgnoreClicksWhileLeaving leaving="rota">
        <CompareDialog rotaRef={rotaRef} />
      </IgnoreClicksWhileLeaving>
    </div>
  );
}
