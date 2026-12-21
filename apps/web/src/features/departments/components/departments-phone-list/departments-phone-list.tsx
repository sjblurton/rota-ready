import { DEPARTMENT_LIMIT, type Department } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { AddDepartmentDialog } from '@/features/departments/components/add-department-dialog/add-department-dialog';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { DepartmentPhonePage } from './department-phone-page/department-phone-page';
import { DepartmentPhoneRow } from './department-phone-row/department-phone-row';

export function DepartmentsPhoneList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [opened, setOpened] = useState<Department | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const rowThatOpened = useRef<HTMLElement | null>(null);

  function open(department: Department, row: HTMLElement) {
    rowThatOpened.current = row;
    setOpened(department);
    setIsOpen(true);
  }

  return (
    <div className="flex flex-col gap-4">
      {departments.length > 1 && (
        <ItemGroup aria-label={t('departments.card.title')} className="gap-0 divide-y border-y">
          {departments.map((department) => (
            <DepartmentPhoneRow key={department.id} department={department} onOpen={open} />
          ))}
        </ItemGroup>
      )}
      {departments.length <= 1 && <p className="text-sm text-muted-foreground">{t('departments.onPhone.single')}</p>}
      {departments.length > 1 && (
        <p className="text-sm text-muted-foreground">
          {t('departments.card.count', { count: departments.length, limit: DEPARTMENT_LIMIT })}
        </p>
      )}
      <AddDepartmentDialog venueId={venueId} />
      <FormDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        fullScreenUntil="lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          rowThatOpened.current?.focus();
        }}
        title={opened?.name}
        description={t('departments.onPhone.pageDescription')}
      >
        {opened && <DepartmentPhonePage venueId={venueId} department={opened} onDone={() => setIsOpen(false)} />}
      </FormDialog>
    </div>
  );
}
