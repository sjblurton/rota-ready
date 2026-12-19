import type { Department } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Accordion, AccordionItem } from '@/shadcn/components/ui/accordion';
import { FieldDescription, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { DepartmentHoursFields } from './department-hours-fields/department-hours-fields';
import { useExpandedDepartments } from './use-expanded-departments';

type DepartmentsHoursFieldsProps = { venueId: string; departments: Department[] };

export function DepartmentsHoursFields({ venueId, departments }: DepartmentsHoursFieldsProps) {
  const { t } = useTranslation();
  const { expanded, setExpanded } = useExpandedDepartments(departments);

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">{t('specialDays.form.departments')}</FieldLegend>
      <FieldDescription>{t('specialDays.form.departmentsDescription')}</FieldDescription>
      <Accordion type="multiple" value={expanded} onValueChange={setExpanded} className="gap-2">
        {departments.map((department, index) => (
          <AccordionItem key={department.id} value={department.id} className="rounded-md border px-3">
            <DepartmentHoursFields venueId={venueId} department={department} index={index} />
          </AccordionItem>
        ))}
      </Accordion>
    </FieldSet>
  );
}
