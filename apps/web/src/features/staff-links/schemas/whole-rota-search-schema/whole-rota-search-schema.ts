import { isWeekStart } from '@rota-ready/shared';
import { z } from 'zod';

export const wholeRotaSearchSchema = z.object({
  rota: z.literal(true).optional().catch(undefined),
  week: z.string().refine(isWeekStart).optional().catch(undefined),
  department: z.uuid().optional().catch(undefined),
});

export type WholeRotaSearch = z.infer<typeof wholeRotaSearchSchema>;
