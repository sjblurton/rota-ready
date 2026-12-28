import type { Department } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Accordion } from '@/components/accordion/accordion';
import { AccordionItem } from '@/components/accordion-item/accordion-item';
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
    ? { legend: 'strong' as const, list: 'page-rows' as const, row: 'page-row' as const }
    : { legend: 'medium' as const, list: 'cards' as const, row: 'card' as const };

  return (
    <FieldSet gap="small">
      <FieldLegend variant="label" look={looks.legend}>
        {t('specialDays.form.departments')}
      </FieldLegend>
      <FieldDescription>{t('specialDays.form.departmentsDescription')}</FieldDescription>
      <Accordion type="multiple" value={expanded} onValueChange={setExpanded} layout={looks.list}>
        {departments.map((department, index) => (
          <AccordionItem key={department.id} value={department.id} look={looks.row}>
            <DepartmentHoursFields venueId={venueId} department={department} index={index} />
          </AccordionItem>
        ))}
      </Accordion>
    </FieldSet>
  );
}
