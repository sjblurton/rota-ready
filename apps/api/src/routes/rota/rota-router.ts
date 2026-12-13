import { apiErrorCode, isWeekStart } from '@rota-ready/shared';
import { Router } from 'express';
import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Logger } from 'pino';
import type { Clock } from '#src/lib/clock.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import { sendError } from '#src/lib/http-errors.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { addRowContract } from '#src/routes/rota/add-row/add-row-contract.js';
import { addRowController } from '#src/routes/rota/add-row/add-row-controller.js';
import { createAddRowService } from '#src/routes/rota/add-row/add-row-service.js';
import { addShiftContract } from '#src/routes/rota/add-shift/add-shift-contract.js';
import { addShiftController } from '#src/routes/rota/add-shift/add-shift-controller.js';
import { createAddShiftService } from '#src/routes/rota/add-shift/add-shift-service.js';
import { askController } from '#src/routes/rota/ask/ask-controller.js';
import { createAskService } from '#src/routes/rota/ask/ask-service.js';
import type { DraftAvailability } from '#src/modules/draft/draft-availability.js';
import type { DraftSettings } from '#src/modules/draft/draft-settings.js';
import { draftAllowanceContract } from '#src/routes/rota/draft-allowance/draft-allowance-contract.js';
import { draftAllowanceController } from '#src/routes/rota/draft-allowance/draft-allowance-controller.js';
import { createDraftAllowanceService } from '#src/routes/rota/draft-allowance/draft-allowance-service.js';
import type { AskSettings } from '#src/modules/ask/ask-settings.js';
import { draftContract } from '#src/routes/rota/draft/draft-contract.js';
import { draftController } from '#src/routes/rota/draft/draft-controller.js';
import { createDraftService } from '#src/routes/rota/draft/draft-service.js';
import { copyLastWeekContract } from '#src/routes/rota/copy-last-week/copy-last-week-contract.js';
import { copyLastWeekController } from '#src/routes/rota/copy-last-week/copy-last-week-controller.js';
import { createCopyLastWeekService } from '#src/routes/rota/copy-last-week/copy-last-week-service.js';
import { deleteShiftContract } from '#src/routes/rota/delete-shift/delete-shift-contract.js';
import { deleteShiftController } from '#src/routes/rota/delete-shift/delete-shift-controller.js';
import { createDeleteShiftService } from '#src/routes/rota/delete-shift/delete-shift-service.js';
import { editShiftContract } from '#src/routes/rota/edit-shift/edit-shift-contract.js';
import { editShiftController } from '#src/routes/rota/edit-shift/edit-shift-controller.js';
import { createEditShiftService } from '#src/routes/rota/edit-shift/edit-shift-service.js';
import { getRotaContract } from '#src/routes/rota/get-rota/get-rota-contract.js';
import { getRotaController } from '#src/routes/rota/get-rota/get-rota-controller.js';
import { createGetRotaService } from '#src/routes/rota/get-rota/get-rota-service.js';
import { getRotaStatusesContract } from '#src/routes/rota/get-rota-statuses/get-rota-statuses-contract.js';
import { getRotaStatusesController } from '#src/routes/rota/get-rota-statuses/get-rota-statuses-controller.js';
import { createGetRotaStatusesService } from '#src/routes/rota/get-rota-statuses/get-rota-statuses-service.js';
import { publishContract } from '#src/routes/rota/publish/publish-contract.js';
import { publishController } from '#src/routes/rota/publish/publish-controller.js';
import { createPublishService } from '#src/routes/rota/publish/publish-service.js';
import { removeRowContract } from '#src/routes/rota/remove-row/remove-row-contract.js';
import { removeRowController } from '#src/routes/rota/remove-row/remove-row-controller.js';
import { createRemoveRowService } from '#src/routes/rota/remove-row/remove-row-service.js';
import { sendUpdatesContract } from '#src/routes/rota/send-updates/send-updates-contract.js';
import { sendUpdatesController } from '#src/routes/rota/send-updates/send-updates-controller.js';
import { createSendUpdatesService } from '#src/routes/rota/send-updates/send-updates-service.js';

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
  const add = addShiftController(createAddShiftService({ db }), clock);
  const edit = editShiftController(createEditShiftService({ db }), clock);
  const remove = deleteShiftController(createDeleteShiftService({ db, clock }));
  return {
    tag: 'Shifts',
    endpoints: [
      endpoint(addShiftContract, add.inDepartment),
      endpoint(editShiftContract, edit.inDepartment),
      endpoint(deleteShiftContract, remove.inDepartment),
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
  answerModel: AnswerModel | null;
  isDraftAvailableFor: DraftAvailability;
  draftSettings: DraftSettings;
}

export function rotaEndpoints(dependencies: RotaEndpointsDependencies): EndpointGroup {
  const {
    db,
    clock,
    bankHolidays,
    staffLinkKey,
    emailSender,
    webUrl,
    logger,
    answerModel,
    isDraftAvailableFor,
    draftSettings,
  } = dependencies;
  const getRota = getRotaController(createGetRotaService({ db, clock, bankHolidays }), clock);
  const getRotaStatuses = getRotaStatusesController(createGetRotaStatusesService({ db }));
  const addRow = addRowController(createAddRowService({ db }));
  const removeRow = removeRowController(createRemoveRowService({ db, clock }));
  const publish = publishController(createPublishService({ db, clock, staffLinkKey, emailSender, webUrl, logger }));
  const sendUpdates = sendUpdatesController(
    createSendUpdatesService({ db, staffLinkKey, emailSender, webUrl, logger }),
  );
  const copyLastWeek = copyLastWeekController(createCopyLastWeekService({ db }), getRota.rotaOf);
  const draft = draftController(
    createDraftService({ db, clock, logger, answerModel, isAvailableFor: isDraftAvailableFor, draftSettings }),
  );
  const draftAllowance = draftAllowanceController(
    createDraftAllowanceService({ db, clock, isAvailableFor: isDraftAvailableFor, draftSettings }),
  );
  return {
    tag: 'Rota',
    endpoints: [
      endpoint(getRotaContract, getRota.inDepartment),
      endpoint(getRotaStatusesContract, getRotaStatuses),
      endpoint(addRowContract, addRow.inDepartment),
      endpoint(removeRowContract, removeRow.inDepartment),
      endpoint(publishContract, publish.inDepartment),
      endpoint(sendUpdatesContract, sendUpdates.inDepartment),
      endpoint(copyLastWeekContract, copyLastWeek.inDepartment),
      endpoint(draftContract, draft.inDepartment),
      endpoint(draftAllowanceContract, draftAllowance.inDepartment),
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
