import type { ReactNode } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ManagerRotaPage } from './manager-rota-page/manager-rota-page';

interface RotaForMemberProps {
  isManager: boolean;
  rotaRef: RotaRef;
  thisWeekStart: string;
  today: string;
  children: ReactNode;
}

export function RotaForMember({ isManager, children, ...week }: RotaForMemberProps) {
  if (!isManager) {
    return children;
  }
  return <ManagerRotaPage {...week}>{children}</ManagerRotaPage>;
}
