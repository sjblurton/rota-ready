import type { Department } from '@rota-ready/shared';
import { ChevronRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/shadcn/components/ui/item';
import { DepartmentPhonePage } from './department-phone-page/department-phone-page';

type DepartmentPhoneRowProps = { venueId: string; department: Department };

export function DepartmentPhoneRow({ venueId, department }: DepartmentPhoneRowProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Item role="listitem" className="rounded-none border-0 p-0">
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        trigger={
          <Button
            variant="ghost"
            className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
          >
            <span className="font-medium wrap-anywhere">{department.name}</span>
            <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
          </Button>
        }
        title={department.name}
        description={t('departments.onPhone.pageDescription')}
      >
        <DepartmentPhonePage venueId={venueId} department={department} onDone={() => setOpen(false)} />
      </FormDialog>
    </Item>
  );
}
