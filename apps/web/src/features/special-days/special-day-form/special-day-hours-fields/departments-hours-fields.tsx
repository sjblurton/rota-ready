import type { Department } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Accordion, AccordionItem } from '@/components/ui/accordion';
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field';
import { DepartmentHoursFields } from '@/features/special-days/special-day-form/special-day-hours-fields/departments-hours-fields/department-hours-fields';
import { useExpandedDepartments } from '@/features/special-days/special-day-form/special-day-hours-fields/departments-hours-fields/use-expanded-departments';

export function DepartmentsHoursFields({ venueId, departments }: { venueId: string; departments: Department[] }) {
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
