import express, { type Express } from 'express';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { apiErrorCode } from '@rota-ready/shared';
import { accessGuards } from '#src/contracts/access.js';
import { apiDocsRouter } from '#src/contracts/api-docs-router.js';
import { endpointRouter } from '#src/contracts/endpoint.js';
import { openApiDocument } from '#src/contracts/openapi-document.js';
import { bankHolidayEndpoints } from '#src/features/bank-holidays/bank-holiday-router.js';
import { createBankHolidayService } from '#src/features/bank-holidays/bank-holiday-service.js';
import { healthEndpoints } from '#src/features/health/health-router.js';
import { openingHoursEndpoints } from '#src/features/opening-hours/opening-hours-router.js';
import { roleEndpoints } from '#src/features/roles/role-router.js';
import { rotaEndpoints, shiftEndpoints } from '#src/features/rota/rota-router.js';
import { createAskService } from '#src/features/rota/ask-service.js';
import { departmentEndpoints } from '#src/features/departments/department-router.js';
import { specialDayEndpoints } from '#src/features/special-days/special-day-router.js';
import { staffMemberEndpoints } from '#src/features/staff-members/staff-member-router.js';
import { shiftNeedEndpoints } from '#src/features/shift-needs/shift-need-router.js';
import { staffLinkEndpoints } from '#src/features/staff-links/staff-link-router.js';
import { withoutStaffLinkToken } from '#src/features/staff-links/staff-link-token.js';
import { unavailableDateEndpoints } from '#src/features/unavailable-dates/unavailable-date-router.js';
import { unavailableEveryWeekEndpoints } from '#src/features/unavailable-every-week/unavailable-every-week-router.js';
import { userEndpoints } from '#src/features/users/user-router.js';
import { venueEndpoints, venueRouter } from '#src/features/venues/venue-router.js';
import type { AskSettings } from '#src/features/rota/ask-settings.js';
import type { AnswerModel } from '#src/lib/answer-model.js';
import type { AuthConfig } from '#src/lib/auth.js';
import type { BankHolidaySource } from '#src/lib/bank-holiday-source.js';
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
  askSettings: AskSettings;
  bankHolidaySource: BankHolidaySource;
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
    askSettings,
    bankHolidaySource,
  } = dependencies;
  const app = express();
  app.disable('x-powered-by');
  app.use(
    pinoHttp({
      logger,
      serializers: {
        req: (req: { url: string }) => ({ ...req, url: withoutStaffLinkToken(req.url) }),
      },
    }),
  );
  app.use(express.json());

  const asks = createAskService({ db, answerModel, clock, askSettings });
  const bankHolidays = createBankHolidayService({ db, clock, source: bankHolidaySource, logger });
  const endpointGroups = [
    roleEndpoints({ db, clock }),
    healthEndpoints({ db }),
    userEndpoints({ db }),
    venueEndpoints({ db, canAskAboutThisWeek: asks.isAvailableFor }),
    openingHoursEndpoints({ db, clock }),
    shiftNeedEndpoints({ db }),
    bankHolidayEndpoints({ db, bankHolidays }),
    unavailableDateEndpoints({ db, clock }),
    unavailableEveryWeekEndpoints({ db, clock }),
    departmentEndpoints({ db, clock }),
    specialDayEndpoints({ db, clock }),
    staffMemberEndpoints({ db, clock, staffLinkKey }),
    staffLinkEndpoints({ db, clock }),
    shiftEndpoints({ db, clock }),
    rotaEndpoints({ db, clock, staffLinkKey, emailSender, webUrl, logger, bankHolidays }),
  ];
  app.use(apiDocsRouter(openApiDocument(endpointGroups)));
  app.use(endpointRouter(endpointGroups, accessGuards({ db, authConfig })));
  app.use('/api/venues', venueRouter({ ...dependencies, asks, bankHolidays }));

  app.use((_req, res) => sendError(res, apiErrorCode.not_found));
  app.use(handleMalformedJson);
  app.use(handleUnexpectedError);

  return app;
}
