import type { Rota } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { RotaStatusBadge } from '@/features/rota/components/rota-status-badge/rota-status-badge';

interface PhoneDepartmentLineProps {
  status: Rota['status'];
  children?: ReactNode;
}

export function PhoneDepartmentLine({ status, children }: PhoneDepartmentLineProps) {
  return (
    <div className="flex min-h-9 min-w-0 items-center justify-center gap-2.5">
      {children}
      <span className="flex shrink-0">
        <RotaStatusBadge status={status} />
      </span>
    </div>
  );
}
