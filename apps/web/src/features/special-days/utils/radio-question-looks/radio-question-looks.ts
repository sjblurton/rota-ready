import { phoneTick } from '@/features/special-days/utils/phone-tick/phone-tick';

export const radioQuestionLooks = {
  phone: { gap: 'tight', legend: 'strong', options: 'flex flex-col gap-0', tick: phoneTick },
  computer: {
    gap: 'small',
    legend: 'medium',
    options: 'flex flex-col gap-3 sm:flex-row sm:gap-6',
    tick: { row: 'normal', control: '', label: 'plain' },
  },
} as const;
