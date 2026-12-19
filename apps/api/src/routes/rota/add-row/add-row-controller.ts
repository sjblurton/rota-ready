import { rotaRowSchema } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { addRowContract } from './add-row-contract.js';
import type { AddRowService } from './add-row-service.js';

export function addRowController(addRow: AddRowService) {
  return {
    inDepartment: handlerFor(addRowContract, async ({ venue, userId, department, params, body: row }) => {
      const result = await addRow({ venue, userId, department, weekStart: params.weekStart, row });
      return result.ok ? reply(rotaRowSchema.parse(row)) : result;
    }),
  };
}
