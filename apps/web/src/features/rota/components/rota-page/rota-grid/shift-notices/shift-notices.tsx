import { TriangleAlert } from 'lucide-react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useShiftNotices } from './use-shift-notices';

type ShiftNoticesProps = {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
};

export function ShiftNotices({ rotaRef, closeOfShiftDepartment }: ShiftNoticesProps) {
  const notices = useShiftNotices(rotaRef, closeOfShiftDepartment);
  if (notices.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-col gap-2 sm:col-span-2">
      {notices.map((notice) => (
        <li
          key={notice}
          className="flex items-start gap-2 rounded-md border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {notice}
        </li>
      ))}
    </ul>
  );
}
