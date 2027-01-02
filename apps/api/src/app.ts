import express, { type Express } from 'express';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { apiErrorCode } from '@rota-ready/shared';
import { accessGuards } from '#src/contracts/checks/access.js';
import { apiDocumentationRouter } from '#src/contracts/docs/api-docs-router.js';
import { endpointRouter } from '#src/contracts/endpoint.js';
import { recordFinders } from '#src/contracts/checks/records.js';
import { openApiDocument } from '#src/contracts/docs/openapi-document.js';
import { bankHolidayEndpoints } from '#src/routes/bank-holidays/bank-holiday-router.js';
import { createBankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { createBrowserStackMapper } from '#src/modules/error-records/map-browser-stack/map-browser-stack.js';
import { browserErrorEndpoints } from '#src/routes/browser-errors/browser-error-router.js';
import { healthEndpoints } from '#src/routes/health/health-router.js';
import { usageEndpoints } from '#src/routes/usage/usage-router.js';
import { operatorEndpoints } from '#src/routes/operator/operator-router.js';
import { openingHoursEndpoints } from '#src/routes/opening-hours/opening-hours-router.js';
import { roleEndpoints } from '#src/routes/roles/role-router.js';
import { rotaEndpoints, shiftEndpoints } from '#src/routes/rota/rota-router.js';
import { draftAvailability } from '#src/modules/draft/draft-availability.js';
import { departmentEndpoints } from '#src/routes/departments/department-router.js';
import { managerEndpoints } from '#src/routes/managers/manager-router.js';
import { specialDayEndpoints } from '#src/routes/special-days/special-day-router.js';
import { staffMemberEndpoints } from '#src/routes/staff-members/staff-member-router.js';
import { shiftNeedEndpoints } from '#src/routes/shift-needs/shift-need-router.js';
import { staffAppEndpoints } from '#src/routes/staff-apps/staff-app-router.js';
import { staffLinkEndpoints } from '#src/routes/staff-links/staff-link-router.js';
import { createNewErrorAlerter } from '#src/modules/error-records/new-error-alert/create-new-error-alerter.js';
import { createApiErrorRecorder } from '#src/modules/error-records/api-error-recorder.js';
import { withoutStaffLinkToken } from '#src/modules/staff-links/staff-link-token.js';
import { unavailableDateEndpoints } from '#src/routes/unavailable-dates/unavailable-date-router.js';
import { unavailableEveryWeekEndpoints } from '#src/routes/unavailable-every-week/unavailable-every-week-router.js';
import { userEndpoints } from '#src/routes/users/user-router.js';
import { venueEndpoints } from '#src/routes/venues/venue-router.js';
import type { DraftSettings } from '#src/modules/draft/draft-settings.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { AuthConfig } from '#src/lib/auth.js';
import type { BankHolidaySource } from '#src/lib/bank-holiday-source.js';
import type { SourceMapSource } from '#src/lib/source-map-source.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import { handleMalformedJson, handleUnexpectedError, sendError } from '#src/lib/http-errors.js';

export interface AppDependencies {
  db: Db;
  clock: Clock;
  authConfig: AuthConfig;
  logger: Logger;
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  answerModel: AnswerModel | null;
  pingIntervalMs: number;
  draftEnabled: boolean;
  draftSettings: DraftSettings;
  bankHolidaySource: BankHolidaySource;
  sourceMapSource: SourceMapSource;
  operatorEmails: readonly string[];
  appVersion: string;
}

export function createApp(dependencies: AppDependencies): Express {
  const {
    db,
    clock,
    authConfig,
    logger,
    staffLinkKey,
    emailSender,
    webUrl,
    answerModel,
    bankHolidaySource,
    sourceMapSource,
    draftEnabled,
    draftSettings,
    operatorEmails,
    appVersion,
  } = dependencies;
  const app = express();
  app.disable('x-powered-by');
  app.use(
    pinoHttp({
      logger,
      customLogLevel: (_req, res, error) => (error || res.statusCode >= 500 ? 'error' : 'info'),
      serializers: {
        req: (req: { url: string }) => ({ ...req, url: withoutStaffLinkToken(req.url) }),
      },
    }),
  );
  app.use(express.json());

  const alertNewError = createNewErrorAlerter({ emailSender, operatorEmails, webUrl, clock, logger });
  const recordApiFailure = createApiErrorRecorder({ db, clock, logger, appVersion, alertNewError });

  const mapBrowserStack = createBrowserStackMapper({ webUrl, source: sourceMapSource, clock });
  const isDraftAvailableFor = draftAvailability(answerModel, draftEnabled);
  const bankHolidays = createBankHolidayService({ db, clock, source: bankHolidaySource, logger });
  const endpointGroups = [
    roleEndpoints({ db, clock }),
    healthEndpoints({ db }),
    userEndpoints({ db }),
    browserErrorEndpoints({ db, clock, mapBrowserStack, alertNewError }),
    usageEndpoints({ db, clock }),
    operatorEndpoints({ db, clock }),
    venueEndpoints({
      db,
      features: {
        canDraftRota: isDraftAvailableFor,
      },
    }),
    openingHoursEndpoints({ db, clock }),
    shiftNeedEndpoints({ db }),
    bankHolidayEndpoints({ db, bankHolidays }),
    unavailableDateEndpoints({ db, clock }),
    unavailableEveryWeekEndpoints({ db, clock }),
    departmentEndpoints({ db, clock }),
    managerEndpoints({ db }),
    specialDayEndpoints({ db, clock, bankHolidays }),
    staffMemberEndpoints({ db, clock, bankHolidays, staffLinkKey }),
    staffLinkEndpoints({ db, clock, bankHolidays, mapBrowserStack, alertNewError }),
    staffAppEndpoints({ db }),
    shiftEndpoints({ db, clock }),
    rotaEndpoints({
      db,
      clock,
      staffLinkKey,
      emailSender,
      webUrl,
      logger,
      bankHolidays,
      answerModel,
      isDraftAvailableFor,
      draftSettings,
    }),
  ];
  app.use(apiDocumentationRouter(openApiDocument(endpointGroups)));
  app.use(
    endpointRouter(endpointGroups, {
      guards: accessGuards({ db, authConfig, operatorEmails }),
      finders: recordFinders({ db }),
      pingIntervalMs: dependencies.pingIntervalMs,
      recordApiFailure,
    }),
  );

  app.use((_req, res) => sendError(res, apiErrorCode.not_found));
  app.use(handleMalformedJson);
  app.use(handleUnexpectedError(recordApiFailure));

  return app;
}
