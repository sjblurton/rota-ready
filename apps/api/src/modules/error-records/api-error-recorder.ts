import type { Request } from 'express';
import type { Logger } from 'pino';
import { ERROR_MESSAGE_MAX_LENGTH, ERROR_SCREEN_MAX_LENGTH, ERROR_STACK_MAX_LENGTH } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { AlertNewError } from '#src/modules/error-records/new-error-alert/create-new-error-alerter.js';
import { saveErrorOccurrence } from './save-error-occurrence.js';
import { ErrorKind, ErrorSource } from '#src/generated/prisma/client.js';

interface ApiFailure {
  message: string;
  stack: string;
}

export type RecordApiFailure = (req: Request, failure: ApiFailure) => void;

const UNMATCHED_ROUTE = 'unmatched';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const NUMBER = /\d+/g;

function withoutRequestValues(message: string) {
  return message.replaceAll(UUID, ':id').replaceAll(NUMBER, '#');
}

function routePathOf(req: Request) {
  const route: unknown = req.route;
  return typeof route === 'object' && route !== null && 'path' in route && typeof route.path === 'string'
    ? route.path
    : UNMATCHED_ROUTE;
}

type CreateApiErrorRecorderArguments = {
  db: Db;
  clock: Clock;
  logger: Logger;
  appVersion: string;
  alertNewError: AlertNewError;
};

export function createApiErrorRecorder({
  db,
  clock,
  logger,
  appVersion,
  alertNewError,
}: CreateApiErrorRecorderArguments): RecordApiFailure {
  return (req, { message, stack }) => {
    const screen = `${req.method} ${routePathOf(req)}`;
    db.$transaction((tx) =>
      saveErrorOccurrence(tx, {
        source: ErrorSource.api,
        kind: ErrorKind.server_error,
        message: withoutRequestValues(message).slice(0, ERROR_MESSAGE_MAX_LENGTH),
        stack: stack.slice(0, ERROR_STACK_MAX_LENGTH),
        stackMapped: false,
        screen: screen.slice(0, ERROR_SCREEN_MAX_LENGTH),
        appVersion,
        browser: 'api',
        venueId: null,
        userId: null,
        occurredAt: clock.now(),
      }),
    )
      .then(alertNewError)
      .catch((error: unknown) => logger.error({ err: error }, 'Could not record an API error'));
  };
}
