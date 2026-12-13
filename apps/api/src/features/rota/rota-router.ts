import { apiErrorCode, isWeekStart } from '@rota-ready/shared';
import { Router } from 'express';
import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Logger } from 'pino';
import type { Clock } from '#src/lib/clock.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import { sendError } from '#src/lib/http-errors.js';
import type { BankHolidayService } from '#src/features/bank-holidays/bank-holiday-service.js';
import { createDepartmentService } from '#src/features/departments/department-service.js';
import { addRowContract, addRowInFirstDepartmentContract } from '#src/features/rota/add-row/add-row-contract.js';
import { addRowController } from '#src/features/rota/add-row/add-row-controller.js';
import { createAddRowService } from '#src/features/rota/add-row/add-row-service.js';
import {
  addShiftContract,
  addShiftInFirstDepartmentContract,
} from '#src/features/rota/add-shift/add-shift-contract.js';
import { addShiftController } from '#src/features/rota/add-shift/add-shift-controller.js';
import { createAddShiftService } from '#src/features/rota/add-shift/add-shift-service.js';
import { askController } from '#src/features/rota/ask/ask-controller.js';
import { createAskService } from '#src/features/rota/ask/ask-service.js';
import type { AskSettings } from '#src/features/rota/ask-settings.js';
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
import { getRotaContract, getRotaInFirstDepartmentContract } from '#src/features/rota/get-rota/get-rota-contract.js';
import { getRotaController } from '#src/features/rota/get-rota/get-rota-controller.js';
import { createGetRotaService } from '#src/features/rota/get-rota/get-rota-service.js';
import { getRotaStatusesContract } from '#src/features/rota/get-rota-statuses/get-rota-statuses-contract.js';
import { getRotaStatusesController } from '#src/features/rota/get-rota-statuses/get-rota-statuses-controller.js';
import { createGetRotaStatusesService } from '#src/features/rota/get-rota-statuses/get-rota-statuses-service.js';
import { publishContract, publishInFirstDepartmentContract } from '#src/features/rota/publish/publish-contract.js';
import { publishController } from '#src/features/rota/publish/publish-controller.js';
import { createPublishService } from '#src/features/rota/publish/publish-service.js';
import {
  removeRowContract,
  removeRowInFirstDepartmentContract,
} from '#src/features/rota/remove-row/remove-row-contract.js';
import { removeRowController } from '#src/features/rota/remove-row/remove-row-controller.js';
import { createRemoveRowService } from '#src/features/rota/remove-row/remove-row-service.js';
import {
  sendUpdatesContract,
  sendUpdatesInFirstDepartmentContract,
} from '#src/features/rota/send-updates/send-updates-contract.js';
import { sendUpdatesController } from '#src/features/rota/send-updates/send-updates-controller.js';
import { createSendUpdatesService } from '#src/features/rota/send-updates/send-updates-service.js';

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

interface RotaEndpointsDependencies {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  logger: Logger;
}

export function rotaEndpoints(dependencies: RotaEndpointsDependencies): EndpointGroup {
  const { db, clock, bankHolidays, staffLinkKey, emailSender, webUrl, logger } = dependencies;
  const departments = createDepartmentService({ db });
  const getRota = getRotaController(createGetRotaService({ db, clock, bankHolidays }), departments, clock);
  const getRotaStatuses = getRotaStatusesController(createGetRotaStatusesService({ db }));
  const addRow = addRowController(createAddRowService({ db }), departments);
  const removeRow = removeRowController(createRemoveRowService({ db, clock }), departments);
  const publish = publishController(
    createPublishService({ db, clock, staffLinkKey, emailSender, webUrl, logger }),
    departments,
  );
  const sendUpdates = sendUpdatesController(
    createSendUpdatesService({ db, staffLinkKey, emailSender, webUrl, logger }),
    departments,
  );
  const copyLastWeek = copyLastWeekController(createCopyLastWeekService({ db }), getRota.rotaOf, departments);
  return {
    tag: 'Rota',
    endpoints: [
      endpoint(getRotaContract, getRota.inDepartment),
      endpoint(getRotaInFirstDepartmentContract, getRota.inFirstDepartment),
      endpoint(getRotaStatusesContract, getRotaStatuses),
      endpoint(addRowContract, addRow.inDepartment),
      endpoint(addRowInFirstDepartmentContract, addRow.inFirstDepartment),
      endpoint(removeRowContract, removeRow.inDepartment),
      endpoint(removeRowInFirstDepartmentContract, removeRow.inFirstDepartment),
      endpoint(publishContract, publish.inDepartment),
      endpoint(publishInFirstDepartmentContract, publish.inFirstDepartment),
      endpoint(sendUpdatesContract, sendUpdates.inDepartment),
      endpoint(sendUpdatesInFirstDepartmentContract, sendUpdates.inFirstDepartment),
      endpoint(copyLastWeekContract, copyLastWeek.inDepartment),
      endpoint(copyLastWeekInFirstDepartmentContract, copyLastWeek.inFirstDepartment),
    ],
  };
}

export function askRouter(dependencies: {
  db: Db;
  clock: Clock;
  answerModel: AnswerModel | null;
  askSettings: AskSettings;
}): Router {
  const { askAboutThisWeek } = askController(createAskService(dependencies), dependencies.askSettings);
  const router = routerOfWeeks();
  router.post('/:weekStart/ask', askAboutThisWeek);
  return router;
}
