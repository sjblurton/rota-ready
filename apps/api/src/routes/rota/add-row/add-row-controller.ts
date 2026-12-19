import { rotaRowSchema } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { addRowContract } from './add-row-contract.js';
import type { AddRowService } from './add-row-service.js';

export function addRowController(addRow: AddRowService) {
  async function added(...input: Parameters<AddRowService>) {
    const [, , , , row] = input;
    const result = await addRow(...input);
    return result.ok ? reply(rotaRowSchema.parse(row)) : result;
  }

  return {
    inDepartment: handlerFor(addRowContract, ({ venue, userId, department, params, body }) =>
      added(venue, userId, department, params.weekStart, body),
    ),
  };
}
