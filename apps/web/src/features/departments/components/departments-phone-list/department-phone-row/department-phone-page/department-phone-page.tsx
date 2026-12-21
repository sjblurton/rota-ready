import type { Department } from '@rota-ready/shared';
import { RenameDepartmentForm } from '@/features/departments/components/rename-department-form/rename-department-form';
import { ArchiveDepartmentDialog } from './archive-department-dialog/archive-department-dialog';

type DepartmentPhonePageProps = { venueId: string; department: Department; onDone: () => void };

export function DepartmentPhonePage({ venueId, department, onDone }: DepartmentPhonePageProps) {
  return (
    <div className="flex flex-col gap-6">
      <RenameDepartmentForm venueId={venueId} department={department} layout="dialog" onDone={onDone} />
      <ArchiveDepartmentDialog venueId={venueId} department={department} onDone={onDone} />
    </div>
  );
}
