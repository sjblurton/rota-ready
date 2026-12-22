export const noShadcnDialogBricksImport = {
  name: '@/shadcn/components/ui/dialog',
  importNames: ['Dialog', 'DialogContent'],
  message:
    'Use Dialog from @/components/dialog/dialog and DialogContent from @/components/dialog-content/dialog-content (ADR-0026).',
};

export const dialogImportersUntilMoved = [
  'apps/web/src/components/form-dialog/form-dialog.tsx',
  'apps/web/src/features/plans/components/upgrade-to-pro-dialog/upgrade-to-pro-dialog.tsx',
];

export const dialogBrickFiles = [
  'apps/web/src/components/dialog/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-content/**/*.{ts,tsx}',
];
