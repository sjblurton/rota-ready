import { type Department } from '@rota-ready/shared';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { IsHeldOpenContext } from '@/lib/hold-open/hold-open';
import { Button } from '@/shadcn/components/ui/button';
import { ArchiveDepartmentConfirmation } from './archive-department-confirmation/archive-department-confirmation';
import { RenameDepartmentForm } from '@/features/departments/components/rename-department-form/rename-department-form';

export type DepartmentEditAction = 'rename' | 'archive';

type DepartmentRowProps = {
  venueId: string;
  department: Department;
  action: DepartmentEditAction | null;
  onEdit: (action: DepartmentEditAction) => void;
  onDone: () => void;
};

export function DepartmentRow({ venueId, department, action, onEdit, onDone }: DepartmentRowProps) {
  const { t } = useTranslation();
  const isHeld = useContext(IsHeldOpenContext);

  if (action === 'rename') {
    return <RenameDepartmentForm venueId={venueId} department={department} layout="row" onDone={onDone} />;
  }
  if (action === 'archive') {
    return <ArchiveDepartmentConfirmation venueId={venueId} department={department} onDone={onDone} />;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-medium break-words">{department.name}</span>
      <span className="flex gap-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={isHeld}
          aria-label={t('departments.rename.label', { name: department.name })}
          onClick={() => onEdit('rename')}
        >
          {t('departments.rename.button')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={isHeld}
          aria-label={t('departments.archive.label', { name: department.name })}
          onClick={() => onEdit('archive')}
        >
          {t('departments.archive.button')}
        </Button>
      </span>
    </div>
  );
}
