import { formatLocalDateRange, planAllows, WEEKDAYS } from '@rota-ready/shared';
import { useQueries, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { bankHolidaysQuery } from '@/features/bank-holidays/queries/bank-holiday-queries/bank-holiday-queries';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { managersQuery } from '@/features/managers/queries/manager-queries/manager-queries';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { useVenueToday, venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { closedWeekdays } from './closed-weekdays';

function useVenueAndDepartmentsSummaries(venueId: string) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));

  return {
    venueName: venue.name,
    staffApp: t('venue.staffApp.summary', venue.staffApp),
    departments:
      departments.length > 1
        ? departments.map((department) => department.name).join(', ')
        : t('settings.onPhone.noDepartments'),
  };
}

const DEPARTMENT_LINES_SHOWN = 2;

function useOpeningHoursSummary(venueId: string) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const hours = useQueries({
    queries: departments.map((department) => openingHoursQuery({ venueId, departmentId: department.id })),
  });

  const haveAllDepartmentsLoaded = hours.every((hour) => hour.data);
  if (!haveAllDepartmentsLoaded) {
    return [t('settings.onPhone.openingHoursUnknown')];
  }

  const lines = departments.map((department, index) => {
    const openingHours = hours[index]?.data;
    const closed = openingHours ? closedWeekdays(openingHours) : [];
    if (closed.length === WEEKDAYS.length) {
      return t('settings.onPhone.noOpeningHours', {
        department: departments.length === 1 ? venue.name : department.name,
      });
    }
    const days = closed.map((weekday) => t(`openingHours.weekday.${weekday}`)).join(', ');
    if (departments.length === 1) {
      return closed.length === 0 ? t('settings.onPhone.openEveryDay') : t('settings.onPhone.closedOn', { days });
    }
    return closed.length === 0
      ? t('settings.onPhone.departmentOpenEveryDay', { department: department.name })
      : t('settings.onPhone.departmentClosedOn', { department: department.name, days });
  });

  if (lines.length <= DEPARTMENT_LINES_SHOWN) {
    return lines;
  }
  return [...lines.slice(0, DEPARTMENT_LINES_SHOWN), t('settings.onPhone.moreDepartments')];
}

function useNextSpecialDaySummary(venueId: string) {
  const { t } = useTranslation();
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const today = useVenueToday(venueId);

  const next = specialDays.find((specialDay) => specialDay.date >= today);
  if (!next) {
    return [t('settings.onPhone.noSpecialDayComing')];
  }
  const date = formatLocalDateRange({ firstDate: next.date, lastDate: next.date }, { today }).first;
  return [
    next.note
      ? t('settings.onPhone.nextSpecialDayWithNote', { date, note: next.note })
      : t('settings.onPhone.nextSpecialDay', { date }),
  ];
}

function useCountsSummaries(venueId: string) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: bankHolidays } = useSuspenseQuery(bankHolidaysQuery(venueId));
  const managersAllowed = planAllows[venue.plan].managersAllowed;
  const { data: managers = [] } = useQuery({ ...managersQuery(venueId), enabled: managersAllowed });

  return {
    roles: roles.length === 0 ? t('settings.onPhone.noRoles') : t('settings.onPhone.roles', { count: roles.length }),
    managers: managersAllowed
      ? t('settings.onPhone.managers', { count: managers.length })
      : t('settings.onPhone.managersNotOnPlan'),
    bankHolidays: [t(`bankHolidays.areas.${bankHolidays.area}`)],
  };
}

export function useSettingsSummaries(venueId: string) {
  return {
    ...useVenueAndDepartmentsSummaries(venueId),
    ...useCountsSummaries(venueId),
    openingHours: useOpeningHoursSummary(venueId),
    specialDays: useNextSpecialDaySummary(venueId),
  };
}
