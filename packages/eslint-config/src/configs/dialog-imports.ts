const noShadcnDialogBricksImport = {
  name: '@/shadcn/components/ui/dialog',
  importNames: ['Dialog', 'DialogContent'],
  message:
    'Use Dialog from @/components/dialog/dialog and DialogContent from @/components/dialog-content/dialog-content (ADR-0026).',
};

const noShadcnAlertDialogBricksImport = {
  name: '@/shadcn/components/ui/alert-dialog',
  importNames: ['AlertDialog'],
  message: 'Use AlertDialog from @/components/alert-dialog/alert-dialog, or askToConfirm for a yes or no (ADR-0026).',
};

const noShadcnSheetBricksImport = {
  name: '@/shadcn/components/ui/sheet',
  importNames: ['Sheet', 'SheetContent'],
  message:
    'Use SideSheet from @/components/side-sheet/side-sheet and SideSheetContent from @/components/side-sheet-content/side-sheet-content (ADR-0026).',
};

export const noShadcnBricksImports = [
  noShadcnDialogBricksImport,
  noShadcnAlertDialogBricksImport,
  noShadcnSheetBricksImport,
];

export const dialogImportersUntilMoved = ['apps/web/src/components/form-dialog/form-dialog.tsx'];

export const dialogBrickFiles = [
  'apps/web/src/components/dialog/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-content/**/*.{ts,tsx}',
  'apps/web/src/components/alert-dialog/**/*.{ts,tsx}',
  'apps/web/src/components/side-sheet/**/*.{ts,tsx}',
  'apps/web/src/components/side-sheet-content/**/*.{ts,tsx}',
];
