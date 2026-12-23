import { planAllows, WEEKDAYS } from '@rota-ready/shared';
import { useQueries, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { bankHolidaysQuery } from '@/features/bank-holidays/queries/bank-holiday-queries/bank-holiday-queries';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { managersQuery } from '@/features/managers/queries/manager-queries/manager-queries';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { closedWeekdays } from './closed-weekdays';

function useVenueAndDepartmentsSummaries(venueId: string) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));

  return {
    venueName: venue.name,
    departments:
      departments.length > 1
        ? departments.map((department) => department.name).join(', ')
        : t('settings.onPhone.noDepartments'),
  };
}

function useOpeningHoursSummary(venueId: string) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const hours = useQueries({
    queries: departments.map((department) => openingHoursQuery({ venueId, departmentId: department.id })),
  });

  const haveAllDepartmentsLoaded = hours.every((hour) => hour.data);
  if (!haveAllDepartmentsLoaded) {
    return t('settings.onPhone.openingHoursUnknown');
  }

  const closures = departments.flatMap((department, index) => {
    const openingHours = hours[index]?.data;
    if (openingHours && closedWeekdays(openingHours).length === WEEKDAYS.length) {
      return [t('settings.onPhone.noOpeningHours', { department: department.name })];
    }
    const closed = (openingHours ? closedWeekdays(openingHours) : []).map((weekday) =>
      t(`openingHours.weekday.${weekday}`),
    );
    if (closed.length === 0) {
      return [];
    }
    if (departments.length === 1) {
      return [t('settings.onPhone.closedOn', { days: closed.join(', ') })];
    }
    return [t('settings.onPhone.departmentClosedOn', { department: department.name, days: closed.join(', ') })];
  });

  return closures.length === 0 ? t('settings.onPhone.openEveryDay') : closures.join('; ');
}

function useCountsSummaries(venueId: string) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const { data: bankHolidays } = useSuspenseQuery(bankHolidaysQuery(venueId));
  const managersAllowed = planAllows[venue.plan].managersAllowed;
  const { data: managers = [] } = useQuery({ ...managersQuery(venueId), enabled: managersAllowed });

  return {
    roles: roles.length === 0 ? t('settings.onPhone.noRoles') : t('settings.onPhone.roles', { count: roles.length }),
    managers: managersAllowed
      ? t('settings.onPhone.managers', { count: managers.length })
      : t('settings.onPhone.managersNotOnPlan'),
    specialDays: t('settings.onPhone.specialDaysAndBankHolidays', {
      specialDays: t('settings.onPhone.specialDays', { count: specialDays.length }),
      area: t(`bankHolidays.areas.${bankHolidays.area}`),
    }),
  };
}

export function useSettingsSummaries(venueId: string) {
  return {
    ...useVenueAndDepartmentsSummaries(venueId),
    ...useCountsSummaries(venueId),
    openingHours: useOpeningHoursSummary(venueId),
  };
}
