import { z } from 'zod';

export const wholeRotaSearchSchema = z.object({ rota: z.literal(true).optional().catch(undefined) });
