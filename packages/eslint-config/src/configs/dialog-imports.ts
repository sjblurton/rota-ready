export const noShadcnDialogImport = {
  regex: '^@/shadcn/components/ui/(alert-)?dialog$',
  message:
    'Import Dialog and AlertDialog parts from @/components/dialog/dialog. Only components/dialog/ imports shadcn dialogs (ADR-0026).',
};

export const dialogImportersUntilMoved = [
  'apps/web/src/features/staff-members/components/staff-page/staff-table/staff-phone-list/staff-phone-row/staff-phone-person/staff-phone-person.tsx',
  'apps/web/src/features/staff-members/components/staff-page/staff-member-form-buttons/staff-member-form-buttons.tsx',
  'apps/web/src/features/staff-links/components/staff-link-page/upcoming-shifts/respond-to-shift/decline-shift-dialog/decline-shift-form/decline-shift-form.tsx',
  'apps/web/src/features/staff-links/components/staff-link-dialog/regenerate-staff-link-dialog/regenerate-staff-link-dialog.tsx',
  'apps/web/src/features/special-days/components/special-days-card/special-day-row/edit-special-day-dialog/edit-special-day-form/edit-special-day-form.tsx',
  'apps/web/src/features/staff-members/components/staff-page/archive-staff-member-dialog/archive-staff-member-dialog.tsx',
  'apps/web/src/features/staff-links/components/staff-link-dialog/staff-link-dialog.tsx',
  'apps/web/src/features/special-days/components/add-special-day-form/add-special-day-form.tsx',
  'apps/web/src/features/special-days/components/cancel-button/cancel-button.tsx',
  'apps/web/src/features/shift-needs/components/day-shift-needs/edit-shift-need-dialog/edit-shift-need-form/edit-shift-need-form.tsx',
  'apps/web/src/features/shift-needs/components/day-shift-needs/add-shift-need-dialog/add-shift-need-form/no-roles-in-department/no-roles-in-department.tsx',
  'apps/web/src/features/shift-needs/components/day-shift-needs/add-shift-need-dialog/add-shift-need-form/add-shift-need-form.tsx',
  'apps/web/src/features/shift-needs/components/day-shift-needs/cancel-button/cancel-button.tsx',
  'apps/web/src/features/rota/components/rota-page/send-updates-dialog/send-updates-dialog.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/shift-fields/new-shift-role-dialog/new-shift-role-dialog.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/remove-from-rota-button/remove-from-rota-button.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/edit-shift-dialog/edit-shift-form/edit-shift-form.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/edit-shift-dialog/delete-shift-dialog/delete-shift-dialog.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form/add-shift-form.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/edit-shift-dialog/shift-changed-dialog/shift-changed-dialog.tsx',
  'apps/web/src/features/rota/components/rota-page/publish-rota-dialog/publish-rota-dialog.tsx',
  'apps/web/src/features/plans/components/upgrade-to-pro-dialog/upgrade-to-pro-dialog.tsx',
  'apps/web/src/features/opening-hours/components/usual-week-card/department-usual-week/opening-day-column/edit-opening-hours-dialog/edit-day-form/edit-day-form.tsx',
  'apps/web/src/features/departments/components/departments-card/add-department-dialog/add-department-form/add-department-form.tsx',
  'apps/web/src/components/leave-guard-dialog/leave-guard-dialog.tsx',
  'apps/web/src/components/form-dialog/form-dialog.tsx',
];
