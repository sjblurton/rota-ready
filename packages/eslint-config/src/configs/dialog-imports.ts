export const noShadcnDialogBricksImport = {
  name: '@/shadcn/components/ui/dialog',
  importNames: ['Dialog', 'DialogContent'],
  message:
    'Use Dialog from @/components/dialog/dialog and DialogContent from @/components/dialog-content/dialog-content (ADR-0026).',
};

export const noShadcnAlertDialogBricksImport = {
  name: '@/shadcn/components/ui/alert-dialog',
  importNames: ['AlertDialog'],
  message: 'Use AlertDialog from @/components/alert-dialog/alert-dialog, or askToConfirm for a yes or no (ADR-0026).',
};

export const noShadcnBricksImports = [noShadcnDialogBricksImport, noShadcnAlertDialogBricksImport];

export const dialogImportersUntilMoved = [
  'apps/web/src/components/form-dialog/form-dialog.tsx',
  'apps/web/src/features/plans/components/upgrade-to-pro-dialog/upgrade-to-pro-dialog.tsx',
];

export const dialogBrickFiles = [
  'apps/web/src/components/dialog/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-content/**/*.{ts,tsx}',
  'apps/web/src/components/alert-dialog/**/*.{ts,tsx}',
];
