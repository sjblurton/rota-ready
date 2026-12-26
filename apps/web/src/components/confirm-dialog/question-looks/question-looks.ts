import { destructiveLooks } from '@/components/destructive-looks/destructive-looks';

export const phoneQuestionLooks = {
  header: 'grid-cols-[minmax(0,1fr)] place-items-start gap-2 text-left',
  title: 'text-xl leading-tight font-bold wrap-anywhere',
  consequence: 'text-base text-wrap wrap-anywhere text-foreground',
  lines: 'mt-3 text-base',
  failure: 'mt-3 text-base',
  confirm: { variant: 'default', className: '' },
  destructive: destructiveLooks.phone,
} as const;

export const computerQuestionLooks = {
  header: '',
  title: '',
  consequence: '',
  lines: 'text-sm',
  failure: 'text-sm',
  confirm: { variant: 'default', className: '' },
  destructive: destructiveLooks.computer,
} as const;
