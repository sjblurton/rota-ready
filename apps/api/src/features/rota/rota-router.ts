import { apiErrorCode, isWeekStart } from '@rota-ready/shared';
import { Router } from 'express';
import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Logger } from 'pino';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import { sendError } from '#src/lib/http-errors.js';
import { createDepartmentService } from '#src/features/departments/department-service.js';
import {
  addShiftContract,
  addShiftInFirstDepartmentContract,
} from '#src/features/rota/add-shift/add-shift-contract.js';
import { addShiftController } from '#src/features/rota/add-shift/add-shift-controller.js';
import { createAddShiftService } from '#src/features/rota/add-shift/add-shift-service.js';
import {
  copyLastWeekContract,
  copyLastWeekInFirstDepartmentContract,
} from '#src/features/rota/copy-last-week/copy-last-week-contract.js';
import { copyLastWeekController } from '#src/features/rota/copy-last-week/copy-last-week-controller.js';
import { createCopyLastWeekService } from '#src/features/rota/copy-last-week/copy-last-week-service.js';
import {
  deleteShiftContract,
  deleteShiftInFirstDepartmentContract,
} from '#src/features/rota/delete-shift/delete-shift-contract.js';
import { deleteShiftController } from '#src/features/rota/delete-shift/delete-shift-controller.js';
import { createDeleteShiftService } from '#src/features/rota/delete-shift/delete-shift-service.js';
import {
  editShiftContract,
  editShiftInFirstDepartmentContract,
} from '#src/features/rota/edit-shift/edit-shift-contract.js';
import { editShiftController } from '#src/features/rota/edit-shift/edit-shift-controller.js';
import { createEditShiftService } from '#src/features/rota/edit-shift/edit-shift-service.js';
import { publishContract, publishInFirstDepartmentContract } from '#src/features/rota/publish/publish-contract.js';
import { publishController } from '#src/features/rota/publish/publish-controller.js';
import { createPublishService } from '#src/features/rota/publish/publish-service.js';
import {
  sendUpdatesContract,
  sendUpdatesInFirstDepartmentContract,
} from '#src/features/rota/send-updates/send-updates-contract.js';
import { sendUpdatesController } from '#src/features/rota/send-updates/send-updates-controller.js';
import { createSendUpdatesService } from '#src/features/rota/send-updates/send-updates-service.js';
import { askController } from './ask-controller.js';
import type { AskService } from './ask-service.js';
import type { AskSettings } from './ask-settings.js';
import { rotaController } from './rota-controller.js';
import { createRotaService, type RotaServiceDependencies } from './rota-service.js';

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

export function shiftEndpoints({ db, clock }: { db: Db; clock: Clock }): EndpointGroup {
  const departments = createDepartmentService({ db });
  const add = addShiftController(createAddShiftService({ db }), departments, clock);
  const edit = editShiftController(createEditShiftService({ db }), departments, clock);
  const remove = deleteShiftController(createDeleteShiftService({ db, clock }), departments);
  return {
    tag: 'Shifts',
    endpoints: [
      endpoint(addShiftContract, add.inDepartment),
      endpoint(addShiftInFirstDepartmentContract, add.inFirstDepartment),
      endpoint(editShiftContract, edit.inDepartment),
      endpoint(editShiftInFirstDepartmentContract, edit.inFirstDepartment),
      endpoint(deleteShiftContract, remove.inDepartment),
      endpoint(deleteShiftInFirstDepartmentContract, remove.inFirstDepartment),
    ],
  };
}

interface RotaEndpointsDependencies extends RotaServiceDependencies {
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  logger: Logger;
}

export function rotaEndpoints(dependencies: RotaEndpointsDependencies): EndpointGroup {
  const { db, clock, staffLinkKey, emailSender, webUrl, logger } = dependencies;
  const departments = createDepartmentService({ db });
  const publish = publishController(
    createPublishService({ db, clock, staffLinkKey, emailSender, webUrl, logger }),
    departments,
  );
  const sendUpdates = sendUpdatesController(
    createSendUpdatesService({ db, staffLinkKey, emailSender, webUrl, logger }),
    departments,
  );
  const copyLastWeek = copyLastWeekController(
    createCopyLastWeekService({ db }),
    createRotaService(dependencies),
    departments,
    clock,
  );
  return {
    tag: 'Rota',
    endpoints: [
      endpoint(publishContract, publish.inDepartment),
      endpoint(publishInFirstDepartmentContract, publish.inFirstDepartment),
      endpoint(sendUpdatesContract, sendUpdates.inDepartment),
      endpoint(sendUpdatesInFirstDepartmentContract, sendUpdates.inFirstDepartment),
      endpoint(copyLastWeekContract, copyLastWeek.inDepartment),
      endpoint(copyLastWeekInFirstDepartmentContract, copyLastWeek.inFirstDepartment),
    ],
  };
}

export function rotaRouters(dependencies: RotaServiceDependencies & { asks: AskService; askSettings: AskSettings }): {
  weekOfVenue: Router;
  rotaOfDepartment: Router;
} {
  const rotas = rotaController(createRotaService(dependencies), dependencies.clock);
  const asks = askController(dependencies.asks, dependencies.askSettings);

  const weekOfVenue = routerOfWeeks();
  weekOfVenue.get('/:weekStart/statuses', rotas.getRotaStatuses);
  weekOfVenue.post('/:weekStart/ask', asks.askAboutThisWeek);

  const rotaOfDepartment = routerOfWeeks();
  rotaOfDepartment.get('/:weekStart', rotas.getRota);
  rotaOfDepartment.post('/:weekStart/rows', rotas.addRow);
  rotaOfDepartment.delete('/:weekStart/rows/:staffMemberId', rotas.removeRow);

  return { weekOfVenue, rotaOfDepartment };
}
