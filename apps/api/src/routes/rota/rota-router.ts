import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Logger } from 'pino';
import type { Clock } from '#src/lib/clock.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { addRowContract } from '#src/routes/rota/add-row/add-row-contract.js';
import { addRowController } from '#src/routes/rota/add-row/add-row-controller.js';
import { createAddRowService } from '#src/routes/rota/add-row/add-row-service.js';
import { addShiftContract } from '#src/routes/rota/add-shift/add-shift-contract.js';
import { addShiftController } from '#src/routes/rota/add-shift/add-shift-controller.js';
import { createAddShiftService } from '#src/routes/rota/add-shift/add-shift-service.js';
import { addShiftDaysContract } from '#src/routes/rota/add-shift-days/add-shift-days-contract.js';
import { addShiftDaysController } from '#src/routes/rota/add-shift-days/add-shift-days-controller.js';
import { createAddShiftDaysService } from '#src/routes/rota/add-shift-days/add-shift-days-service.js';
import { clearDraftedShiftsContract } from '#src/routes/rota/clear-drafted-shifts/clear-drafted-shifts-contract.js';
import { clearDraftedShiftsController } from '#src/routes/rota/clear-drafted-shifts/clear-drafted-shifts-controller.js';
import { createClearDraftedShiftsService } from '#src/routes/rota/clear-drafted-shifts/clear-drafted-shifts-service.js';
import type { DraftAvailability } from '#src/modules/draft/draft-availability.js';
import type { DraftSettings } from '#src/modules/draft/draft-settings.js';
import { draftAllowanceContract } from '#src/routes/rota/draft-allowance/draft-allowance-contract.js';
import { draftAllowanceController } from '#src/routes/rota/draft-allowance/draft-allowance-controller.js';
import { createDraftAllowanceService } from '#src/routes/rota/draft-allowance/draft-allowance-service.js';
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
import { discardChangesContract } from '#src/routes/rota/discard-changes/discard-changes-contract.js';
import { discardChangesController } from '#src/routes/rota/discard-changes/discard-changes-controller.js';
import { createDiscardChangesService } from '#src/routes/rota/discard-changes/discard-changes-service.js';
import { previewDiscardContract } from '#src/routes/rota/preview-discard/preview-discard-contract.js';
import { previewDiscardController } from '#src/routes/rota/preview-discard/preview-discard-controller.js';
import { createPreviewDiscardService } from '#src/routes/rota/preview-discard/preview-discard-service.js';
import { getShortfallsContract } from '#src/routes/rota/get-shortfalls/get-shortfalls-contract.js';
import { getShortfallsController } from '#src/routes/rota/get-shortfalls/get-shortfalls-controller.js';
import { createGetShortfallsService } from '#src/routes/rota/get-shortfalls/get-shortfalls-service.js';
import { getRecentShiftTimesContract } from '#src/routes/rota/get-recent-shift-times/get-recent-shift-times-contract.js';
import { getRecentShiftTimesController } from '#src/routes/rota/get-recent-shift-times/get-recent-shift-times-controller.js';
import { createGetRecentShiftTimesService } from '#src/routes/rota/get-recent-shift-times/get-recent-shift-times-service.js';
import { getRotaContract } from '#src/routes/rota/get-rota/get-rota-contract.js';
import { getRotaController } from '#src/routes/rota/get-rota/get-rota-controller.js';
import { createGetRotaService } from '#src/routes/rota/get-rota/get-rota-service.js';
import { getPublishedWeekContract } from '#src/routes/rota/get-published-week/get-published-week-contract.js';
import { getPublishedWeekController } from '#src/routes/rota/get-published-week/get-published-week-controller.js';
import { createGetPublishedWeekService } from '#src/routes/rota/get-published-week/get-published-week-service.js';
import { getPublishedRotaContract } from '#src/routes/rota/get-published-rota/get-published-rota-contract.js';
import { getPublishedRotaController } from '#src/routes/rota/get-published-rota/get-published-rota-controller.js';
import { createGetPublishedRotaService } from '#src/routes/rota/get-published-rota/get-published-rota-service.js';
import { getComparisonContract } from '#src/routes/rota/get-comparison/get-comparison-contract.js';
import { getComparisonController } from '#src/routes/rota/get-comparison/get-comparison-controller.js';
import { createGetComparisonService } from '#src/routes/rota/get-comparison/get-comparison-service.js';
import { getRotaStatusesContract } from '#src/routes/rota/get-rota-statuses/get-rota-statuses-contract.js';
import { getRotaStatusesController } from '#src/routes/rota/get-rota-statuses/get-rota-statuses-controller.js';
import { createGetRotaStatusesService } from '#src/routes/rota/get-rota-statuses/get-rota-statuses-service.js';
import { previewRestWarningsContract } from '#src/routes/rota/preview-rest-warnings/preview-rest-warnings-contract.js';
import { previewRestWarningsController } from '#src/routes/rota/preview-rest-warnings/preview-rest-warnings-controller.js';
import { createPreviewRestWarningsService } from '#src/routes/rota/preview-rest-warnings/preview-rest-warnings-service.js';
import { publishContract } from '#src/routes/rota/publish/publish-contract.js';
import { publishController } from '#src/routes/rota/publish/publish-controller.js';
import { createPublishService } from '#src/routes/rota/publish/publish-service.js';
import { removeRowContract } from '#src/routes/rota/remove-row/remove-row-contract.js';
import { removeRowController } from '#src/routes/rota/remove-row/remove-row-controller.js';
import { createRemoveRowService } from '#src/routes/rota/remove-row/remove-row-service.js';
import { sendUpdatesContract } from '#src/routes/rota/send-updates/send-updates-contract.js';
import { sendUpdatesController } from '#src/routes/rota/send-updates/send-updates-controller.js';
import { createSendUpdatesService } from '#src/routes/rota/send-updates/send-updates-service.js';

type ShiftEndpointsArguments = { db: Db; clock: Clock };

export function shiftEndpoints({ db, clock }: ShiftEndpointsArguments): EndpointGroup {
  const add = addShiftController(createAddShiftService({ db, clock }), clock);
  const severalDays = addShiftDaysController(createAddShiftDaysService({ db, clock }), clock);
  const edit = editShiftController(createEditShiftService({ db, clock }), clock);
  const remove = deleteShiftController(createDeleteShiftService({ db, clock }));
  const recentTimes = getRecentShiftTimesController(createGetRecentShiftTimesService({ db }));
  const restBeforeSaving = previewRestWarningsController(createPreviewRestWarningsService({ db }));
  return {
    tag: 'Shifts',
    endpoints: [
      endpoint(getRecentShiftTimesContract, recentTimes),
      endpoint(previewRestWarningsContract, restBeforeSaving),
      endpoint(addShiftContract, add.inDepartment),
      endpoint(addShiftDaysContract, severalDays.inDepartment),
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
  const rotaView = getRotaController(createGetRotaService({ db, clock, bankHolidays }), clock);
  const getPublishedRota = getPublishedRotaController(createGetPublishedRotaService({ db, clock, bankHolidays }));
  const getRotaStatuses = getRotaStatusesController(createGetRotaStatusesService({ db }));
  const getPublishedWeek = getPublishedWeekController(createGetPublishedWeekService({ db }));
  const getComparison = getComparisonController(createGetComparisonService({ db, clock }));
  const newRow = addRowController(createAddRowService({ db, clock }));
  const rowRemoval = removeRowController(createRemoveRowService({ db, clock }));
  const publish = publishController(createPublishService({ db, clock, staffLinkKey, emailSender, webUrl, logger }));
  const sendUpdates = sendUpdatesController(
    createSendUpdatesService({ db, clock, staffLinkKey, emailSender, webUrl, logger }),
  );
  const previewDiscard = previewDiscardController(createPreviewDiscardService({ db, clock }));
  const discardChanges = discardChangesController(createDiscardChangesService({ db, clock }));
  const copyLastWeek = copyLastWeekController(createCopyLastWeekService({ db, clock }), rotaView.rotaOf);
  const draft = draftController(
    createDraftService({
      db,
      clock,
      logger,
      answerModel,
      isAvailableFor: isDraftAvailableFor,
      draftSettings,
      bankHolidays,
    }),
  );
  const clearDrafted = clearDraftedShiftsController(createClearDraftedShiftsService({ db, clock }));
  const shortfalls = getShortfallsController(createGetShortfallsService({ db, clock }));
  const draftAllowance = draftAllowanceController(
    createDraftAllowanceService({ db, clock, isAvailableFor: isDraftAvailableFor, draftSettings }),
  );
  return {
    tag: 'Rota',
    endpoints: [
      endpoint(getRotaContract, rotaView.inDepartment),
      endpoint(getRotaStatusesContract, getRotaStatuses),
      endpoint(getPublishedRotaContract, getPublishedRota),
      endpoint(getPublishedWeekContract, getPublishedWeek),
      endpoint(getComparisonContract, getComparison),
      endpoint(addRowContract, newRow.inDepartment),
      endpoint(removeRowContract, rowRemoval.inDepartment),
      endpoint(publishContract, publish.inDepartment),
      endpoint(sendUpdatesContract, sendUpdates.inDepartment),
      endpoint(previewDiscardContract, previewDiscard.inDepartment),
      endpoint(discardChangesContract, discardChanges.inDepartment),
      endpoint(copyLastWeekContract, copyLastWeek.inDepartment),
      endpoint(draftContract, draft.inDepartment),
      endpoint(draftAllowanceContract, draftAllowance.inDepartment),
      endpoint(getShortfallsContract, shortfalls.inDepartment),
      endpoint(clearDraftedShiftsContract, clearDrafted.inDepartment),
    ],
  };
}
