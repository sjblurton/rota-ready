import { DEPARTMENT_LIMIT, type Department } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { ItemGroup } from '@/components/item-group/item-group';
import { AddDepartmentDialog } from '@/features/departments/components/add-department-dialog/add-department-dialog';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesByDepartment } from '@/features/departments/utils/roles-by-department/roles-by-department';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { DepartmentPhonePage } from './department-phone-page/department-phone-page';
import { DepartmentPhoneRow } from './department-phone-row/department-phone-row';

export function DepartmentsPhoneList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const [opened, setOpened] = useState<Department | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const rowThatOpened = useRef<HTMLElement | null>(null);

  function open(department: Department, row: HTMLElement) {
    rowThatOpened.current = row;
    setOpened(department);
    setIsOpen(true);
  }

  return (
    <>
      <DialogBody>
        {departments.length > 1 && (
          <ItemGroup aria-label={t('departments.card.title')} layout="top-page-rows">
            {rolesByDepartment(departments, roles).map(({ department, roles: departmentRoles }) => (
              <DepartmentPhoneRow
                key={department.id}
                department={department}
                roleCount={departmentRoles.length}
                onOpen={open}
              />
            ))}
          </ItemGroup>
        )}
        {departments.length <= 1 && <p className="text-sm text-muted-foreground">{t('departments.onPhone.single')}</p>}
        {departments.length > 1 && (
          <p className="text-sm text-muted-foreground">
            {t('departments.card.count', { count: departments.length, limit: DEPARTMENT_LIMIT })}
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        <AddDepartmentDialog venueId={venueId} layout="footer" />
      </DialogFooter>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            rowThatOpened.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{opened?.name}</DialogTitle>
            <DialogDescription>{t('departments.onPhone.pageDescription')}</DialogDescription>
          </DialogHeader>
          {opened && <DepartmentPhonePage venueId={venueId} department={opened} onDone={() => setIsOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
