import { apiErrorCode, isWeekStart } from '@rota-ready/shared';
import { Router } from 'express';
import { sendError } from '#src/lib/http-errors.js';
import { askController } from './ask-controller.js';
import type { AskService } from './ask-service.js';
import type { AskSettings } from './ask-settings.js';
import { rotaController } from './rota-controller.js';
import { createRotaService, type RotaServiceDependencies } from './rota-service.js';
import { shiftController } from './shift-controller.js';
import { createShiftService } from './shift-service.js';

function routerOfWeeks(): Router {
  const router = Router();
  router.param('weekStart', (_req, res, next, weekStart: string) => {
    if (!isWeekStart(weekStart)) {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    next();
  });
  return router;
}

export function rotaRouters(dependencies: RotaServiceDependencies & { asks: AskService; askSettings: AskSettings }): {
  weekOfVenue: Router;
  rotaOfDepartment: Router;
} {
  const { db, clock } = dependencies;
  const rotas = rotaController(createRotaService(dependencies), clock);
  const shifts = shiftController(createShiftService({ db, clock }), clock);
  const asks = askController(dependencies.asks, dependencies.askSettings);

  const weekOfVenue = routerOfWeeks();
  weekOfVenue.get('/:weekStart/statuses', rotas.getRotaStatuses);
  weekOfVenue.post('/:weekStart/ask', asks.askAboutThisWeek);

  const rotaOfDepartment = routerOfWeeks();
  rotaOfDepartment.get('/:weekStart', rotas.getRota);
  rotaOfDepartment.post('/:weekStart/rows', rotas.addRow);
  rotaOfDepartment.delete('/:weekStart/rows/:staffMemberId', rotas.removeRow);
  rotaOfDepartment.post('/:weekStart/shifts', shifts.addShift);
  rotaOfDepartment.patch('/:weekStart/shifts/:shiftId', shifts.editShift);
  rotaOfDepartment.delete('/:weekStart/shifts/:shiftId', shifts.deleteShift);
  rotaOfDepartment.post('/:weekStart/publish', rotas.publishRota);
  rotaOfDepartment.post('/:weekStart/send-updates', rotas.sendUpdates);
  rotaOfDepartment.post('/:weekStart/copy-last-week', rotas.copyLastWeek);

  return { weekOfVenue, rotaOfDepartment };
}
