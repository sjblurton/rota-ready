import type { StaffMemberRole } from '@rota-ready/shared';
import type { TFunction } from 'i18next';

export function roleLabel(t: TFunction, role: StaffMemberRole, usualRole: StaffMemberRole | undefined) {
  return role.id === usualRole?.id ? t('staff.rolePicker.usual', { name: role.name }) : role.name;
}
