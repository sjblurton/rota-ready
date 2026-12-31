import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import type { Db } from '#src/lib/db.js';
import type { MapBrowserStack } from '#src/modules/error-records/map-browser-stack/map-browser-stack.js';
import type { AlertNewError } from '#src/modules/error-records/new-error-alert/create-new-error-alerter.js';
import { createStaffLinkReportLimit } from '#src/modules/staff-link-reports/staff-link-report-limit.js';
import { confirmShownShiftsContract } from '#src/routes/staff-links/confirm-shown-shifts/confirm-shown-shifts-contract.js';
import { confirmShownShiftsController } from '#src/routes/staff-links/confirm-shown-shifts/confirm-shown-shifts-controller.js';
import { createConfirmShownShiftsService } from '#src/routes/staff-links/confirm-shown-shifts/confirm-shown-shifts-service.js';
import { getStaffLinkPageContract } from '#src/routes/staff-links/get-staff-link-page/get-staff-link-page-contract.js';
import { getStaffLinkPageController } from '#src/routes/staff-links/get-staff-link-page/get-staff-link-page-controller.js';
import { createGetStaffLinkPageService } from '#src/routes/staff-links/get-staff-link-page/get-staff-link-page-service.js';
import { getStaffLinkRotaContract } from '#src/routes/staff-links/get-staff-link-rota/get-staff-link-rota-contract.js';
import { getStaffLinkRotaController } from '#src/routes/staff-links/get-staff-link-rota/get-staff-link-rota-controller.js';
import { createGetStaffLinkRotaService } from '#src/routes/staff-links/get-staff-link-rota/get-staff-link-rota-service.js';
import { recordStaffLinkErrorContract } from '#src/routes/staff-links/record-staff-link-error/record-staff-link-error-contract.js';
import { recordStaffLinkErrorController } from '#src/routes/staff-links/record-staff-link-error/record-staff-link-error-controller.js';
import { createRecordStaffLinkErrorService } from '#src/routes/staff-links/record-staff-link-error/record-staff-link-error-service.js';
import { recordStaffLinkPageViewContract } from '#src/routes/staff-links/record-staff-link-page-view/record-staff-link-page-view-contract.js';
import { recordStaffLinkPageViewController } from '#src/routes/staff-links/record-staff-link-page-view/record-staff-link-page-view-controller.js';
import { createRecordStaffLinkPageViewService } from '#src/routes/staff-links/record-staff-link-page-view/record-staff-link-page-view-service.js';
import { setCoverRequestContract } from '#src/routes/staff-links/set-cover-request/set-cover-request-contract.js';
import { setCoverRequestController } from '#src/routes/staff-links/set-cover-request/set-cover-request-controller.js';
import { createSetCoverRequestService } from '#src/routes/staff-links/set-cover-request/set-cover-request-service.js';

type StaffLinkEndpointsArguments = {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
  mapBrowserStack: MapBrowserStack;
  alertNewError: AlertNewError;
};

export function staffLinkEndpoints({
  db,
  clock,
  bankHolidays,
  mapBrowserStack,
  alertNewError,
}: StaffLinkEndpointsArguments): EndpointGroup {
  const reportLimit = createStaffLinkReportLimit(clock);
  return {
    tag: 'Staff Links',
    endpoints: [
      endpoint(
        getStaffLinkPageContract,
        getStaffLinkPageController(createGetStaffLinkPageService({ db, clock }), clock),
      ),
      endpoint(
        getStaffLinkRotaContract,
        getStaffLinkRotaController(createGetStaffLinkRotaService({ db, clock, bankHolidays })),
      ),
      endpoint(setCoverRequestContract, setCoverRequestController(createSetCoverRequestService({ db, clock }), clock)),
      endpoint(
        confirmShownShiftsContract,
        confirmShownShiftsController(createConfirmShownShiftsService({ db, clock })),
      ),
      endpoint(
        recordStaffLinkErrorContract,
        recordStaffLinkErrorController(
          createRecordStaffLinkErrorService({ db, clock, mapBrowserStack, reportLimit, alertNewError }),
        ),
      ),
      endpoint(
        recordStaffLinkPageViewContract,
        recordStaffLinkPageViewController(createRecordStaffLinkPageViewService({ db, clock, reportLimit })),
      ),
    ],
  };
}
