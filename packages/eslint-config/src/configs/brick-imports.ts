const noShadcnDialogBricksImport = {
  name: '@/shadcn/components/ui/dialog',
  importNames: ['Dialog', 'DialogContent', 'DialogDescription', 'DialogFooter', 'DialogHeader', 'DialogTitle'],
  message: 'Use our brick of the same name, from its own folder in @/components (ADR-0028).',
};

const noShadcnAlertDialogBricksImport = {
  name: '@/shadcn/components/ui/alert-dialog',
  importNames: ['AlertDialog'],
  message: 'Use askToConfirm for a yes or no, or the Dialog bricks for more than a question (ADR-0026).',
};

const noShadcnSheetBricksImport = {
  name: '@/shadcn/components/ui/sheet',
  importNames: ['Sheet', 'SheetContent', 'SheetDescription', 'SheetFooter', 'SheetHeader'],
  message:
    'Use SheetHeader, SheetDescription, SideSheet, SideSheetContent or SideSheetFooter, each from its own folder in @/components (ADR-0028).',
};

const noShadcnAccordionBricksImport = {
  name: '@/shadcn/components/ui/accordion',
  importNames: ['Accordion', 'AccordionContent', 'AccordionItem', 'AccordionTrigger'],
  message: 'Use our brick of the same name, from its own folder in @/components (ADR-0028).',
};

const noShadcnItemBricksImport = {
  name: '@/shadcn/components/ui/item',
  importNames: [
    'Item',
    'ItemActions',
    'ItemContent',
    'ItemDescription',
    'ItemFooter',
    'ItemGroup',
    'ItemHeader',
    'ItemTitle',
  ],
  message: 'Use our brick of the same name, from its own folder in @/components (ADR-0028).',
};

const noShadcnCardBricksImport = {
  name: '@/shadcn/components/ui/card',
  importNames: ['Card', 'CardAction', 'CardContent', 'CardDescription', 'CardFooter', 'CardHeader', 'CardTitle'],
  message: 'Use our brick of the same name, from its own folder in @/components (ADR-0028).',
};

const noShadcnNativeFieldBricksImports = [
  { brick: 'Input', module: 'input' },
  { brick: 'Textarea', module: 'textarea' },
  { brick: 'NativeSelect', module: 'native-select' },
].map(({ brick, module }) => ({
  name: `@/shadcn/components/ui/${module}`,
  importNames: [brick],
  message: `Use our ${brick} brick, from @/components/${module} (ADR-0028).`,
}));

export const noShadcnBricksImports = [
  noShadcnDialogBricksImport,
  noShadcnAlertDialogBricksImport,
  noShadcnSheetBricksImport,
  noShadcnItemBricksImport,
  noShadcnAccordionBricksImport,
  noShadcnCardBricksImport,
  ...noShadcnNativeFieldBricksImports,
];

export const brickFiles = [
  'apps/web/src/components/accordion/**/*.{ts,tsx}',
  'apps/web/src/components/accordion-content/**/*.{ts,tsx}',
  'apps/web/src/components/accordion-item/**/*.{ts,tsx}',
  'apps/web/src/components/accordion-trigger/**/*.{ts,tsx}',
  'apps/web/src/components/dialog/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-content/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-description/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-footer/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-header/**/*.{ts,tsx}',
  'apps/web/src/components/dialog-title/**/*.{ts,tsx}',
  'apps/web/src/components/confirm-dialog/alert-dialog/**/*.{ts,tsx}',
  'apps/web/src/components/sheet-description/**/*.{ts,tsx}',
  'apps/web/src/components/sheet-header/**/*.{ts,tsx}',
  'apps/web/src/components/side-sheet/**/*.{ts,tsx}',
  'apps/web/src/components/side-sheet-content/**/*.{ts,tsx}',
  'apps/web/src/components/side-sheet-footer/**/*.{ts,tsx}',
  'apps/web/src/components/item/**/*.{ts,tsx}',
  'apps/web/src/components/item-actions/**/*.{ts,tsx}',
  'apps/web/src/components/item-content/**/*.{ts,tsx}',
  'apps/web/src/components/item-description/**/*.{ts,tsx}',
  'apps/web/src/components/item-footer/**/*.{ts,tsx}',
  'apps/web/src/components/item-group/**/*.{ts,tsx}',
  'apps/web/src/components/item-header/**/*.{ts,tsx}',
  'apps/web/src/components/item-title/**/*.{ts,tsx}',
  'apps/web/src/components/card/**/*.{ts,tsx}',
  'apps/web/src/components/card-action/**/*.{ts,tsx}',
  'apps/web/src/components/card-content/**/*.{ts,tsx}',
  'apps/web/src/components/card-description/**/*.{ts,tsx}',
  'apps/web/src/components/card-footer/**/*.{ts,tsx}',
  'apps/web/src/components/card-header/**/*.{ts,tsx}',
  'apps/web/src/components/card-title/**/*.{ts,tsx}',
  'apps/web/src/components/input/**/*.{ts,tsx}',
  'apps/web/src/components/textarea/**/*.{ts,tsx}',
  'apps/web/src/components/native-select/**/*.{ts,tsx}',
];
