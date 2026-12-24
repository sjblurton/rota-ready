import type { Department } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Accordion, AccordionItem } from '@/shadcn/components/ui/accordion';
import { FieldDescription, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DepartmentHoursFields } from './department-hours-fields/department-hours-fields';
import { useExpandedDepartments } from './use-expanded-departments';

type DepartmentsHoursFieldsProps = { venueId: string; departments: Department[] };

export function DepartmentsHoursFields({ venueId, departments }: DepartmentsHoursFieldsProps) {
  const { t } = useTranslation();
  const { expanded, setExpanded } = useExpandedDepartments(departments);
  const isPhone = usePhoneLayout();
  const looks = isPhone
    ? { legend: 'font-semibold data-[variant=label]:text-base', list: '-mx-4 w-auto border-y', row: 'px-3.5' }
    : { legend: '', list: 'gap-2', row: 'rounded-md border px-3' };

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label" className={looks.legend}>
        {t('specialDays.form.departments')}
      </FieldLegend>
      <FieldDescription>{t('specialDays.form.departmentsDescription')}</FieldDescription>
      <Accordion type="multiple" value={expanded} onValueChange={setExpanded} className={looks.list}>
        {departments.map((department, index) => (
          <AccordionItem key={department.id} value={department.id} className={looks.row}>
            <DepartmentHoursFields venueId={venueId} department={department} index={index} />
          </AccordionItem>
        ))}
      </Accordion>
    </FieldSet>
  );
}
