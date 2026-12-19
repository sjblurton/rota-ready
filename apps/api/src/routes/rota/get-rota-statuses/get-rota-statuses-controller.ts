import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { onlyOpenTo } from '#src/modules/venues/require-venue-viewer.js';
import { getRotaStatusesContract } from './get-rota-statuses-contract.js';
import type { GetRotaStatusesService } from './get-rota-statuses-service.js';

export function getRotaStatusesController(getRotaStatuses: GetRotaStatusesService) {
  return handlerFor(getRotaStatusesContract, async (viewer) => {
    const statuses = await getRotaStatuses(viewer.venue, viewer.params.weekStart);
    return reply(onlyOpenTo(viewer, statuses, ({ departmentId }) => departmentId));
  });
}
