import type { Department } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Accordion, AccordionItem } from '@/shadcn/components/ui/accordion';
import { FieldDescription } from '@/components/field-description/field-description';
import { FieldLegend } from '@/components/field-legend/field-legend';
import { FieldSet } from '@/components/field-set/field-set';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DepartmentHoursFields } from './department-hours-fields/department-hours-fields';
import { useExpandedDepartments } from './use-expanded-departments';

type DepartmentsHoursFieldsProps = { venueId: string; departments: Department[] };

export function DepartmentsHoursFields({ venueId, departments }: DepartmentsHoursFieldsProps) {
  const { t } = useTranslation();
  const { expanded, setExpanded } = useExpandedDepartments(departments);
  const isPhone = usePhoneLayout();
  const looks = isPhone
    ? { legend: 'strong' as const, list: '-mx-4 w-auto border-y', row: 'px-3.5' }
    : { legend: 'medium' as const, list: 'gap-2', row: 'rounded-md border px-3' };

  return (
    <FieldSet gap="small">
      <FieldLegend variant="label" look={looks.legend}>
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
