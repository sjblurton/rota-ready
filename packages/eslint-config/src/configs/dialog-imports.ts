const noShadcnDialogBricksImport = {
  name: '@/shadcn/components/ui/dialog',
  importNames: ['Dialog', 'DialogContent', 'DialogDescription', 'DialogFooter', 'DialogHeader', 'DialogTitle'],
  message: 'Use our brick of the same name, from its own folder in @/components (ADR-0028).',
};

const noShadcnAlertDialogBricksImport = {
  name: '@/shadcn/components/ui/alert-dialog',
  importNames: ['AlertDialog'],
  message: 'Use AlertDialog from @/components/alert-dialog/alert-dialog, or askToConfirm for a yes or no (ADR-0026).',
};

const noShadcnSheetBricksImport = {
  name: '@/shadcn/components/ui/sheet',
  importNames: ['Sheet', 'SheetContent', 'SheetDescription', 'SheetFooter', 'SheetHeader'],
  message:
    'Use SheetHeader, SheetDescription, SideSheet, SideSheetContent or SideSheetFooter, each from its own folder in @/components (ADR-0028).',
};

export const noShadcnBricksImports = [
  noShadcnDialogBricksImport,
  noShadcnAlertDialogBricksImport,
  noShadcnSheetBricksImport,
];

export const dialogBrickFiles = [
  'apps/web/src/components/dialog/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-content/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-description/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-footer/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-header/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-title/**/*.{ts,tsx}',
  'apps/web/src/components/alert-dialog/**/*.{ts,tsx}',
  'apps/web/src/components/sheet-description/**/*.{ts,tsx}',
  'apps/web/src/components/sheet-header/**/*.{ts,tsx}',
  'apps/web/src/components/side-sheet/**/*.{ts,tsx}',
  'apps/web/src/components/side-sheet-content/**/*.{ts,tsx}',
  'apps/web/src/components/side-sheet-footer/**/*.{ts,tsx}',
];
