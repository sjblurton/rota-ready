import type { Logger } from 'pino';
import type { Clock } from '#src/lib/clock.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import { createHourlyAlertLimit } from './hourly-alert-limit.js';
import { newErrorEmail, type NewErrorGroup } from './new-error-email.js';
import { ErrorSource } from '#src/generated/prisma/client.js';

export type AlertNewError = (group: NewErrorGroup | null) => void;

type CreateNewErrorAlerterArguments = {
  emailSender: EmailSender;
  operatorEmails: readonly string[];
  webUrl: string;
  clock: Clock;
  logger: Logger;
};

export function createNewErrorAlerter({
  emailSender,
  operatorEmails,
  webUrl,
  clock,
  logger,
}: CreateNewErrorAlerterArguments): AlertNewError {
  const askToAlertAboutApi = createHourlyAlertLimit();
  const askToAlertAboutBrowser = createHourlyAlertLimit();

  async function emailOperators(group: NewErrorGroup, isLastOfTheHour: boolean) {
    const { subject, text } = newErrorEmail({ group, webUrl, isLastOfTheHour });
    const results = await Promise.all(operatorEmails.map((to) => emailSender.send({ to, subject, text })));
    if (results.some(({ ok }) => !ok)) {
      logger.error('Could not email the Operator about a new error');
    }
  }

  return (group) => {
    if (group === null || operatorEmails.length === 0) {
      return;
    }
    const askToAlert = group.source === ErrorSource.api ? askToAlertAboutApi : askToAlertAboutBrowser;
    const permission = askToAlert(clock.now());
    if (!permission.isAllowed) {
      return;
    }
    emailOperators(group, permission.isLastOfTheHour).catch((error: unknown) =>
      logger.error({ err: error }, 'Could not email the Operator about a new error'),
    );
  };
}
