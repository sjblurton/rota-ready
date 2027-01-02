import type { MemberRole } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';

export type RotaOfArguments = { venue: Venue; role: MemberRole; department: RotaDepartment; weekStart: string };
