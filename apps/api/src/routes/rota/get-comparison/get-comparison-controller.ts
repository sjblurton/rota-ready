import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getComparisonContract } from './get-comparison-contract.js';
import type { GetComparisonService } from './get-comparison-service.js';

export function getComparisonController(getComparison: GetComparisonService) {
  return handlerFor(getComparisonContract, async ({ venue, department, role, userId, params }) => {
    const result = await getComparison(venue, {
      department,
      weekStart: params.weekStart,
      asked: { role, userId },
    });
    return result.ok ? reply(result.comparison) : result;
  });
}
