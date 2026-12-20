import { z } from 'zod';

export const DATA_RETENTION_DAYS = 90;

export const operatorSchema = z.object({
  email: z.email(),
});

export type Operator = z.infer<typeof operatorSchema>;
