import type { ErrorSource } from '@rota-ready/shared';

export interface NewErrorGroup {
  source: ErrorSource;
  message: string;
  screen: string;
  appVersion: string;
  occurredAt: Date;
}

type NewErrorEmailArguments = {
  group: NewErrorGroup;
  webUrl: string;
  isLastOfTheHour: boolean;
};

const WHERE_IT_CAME_FROM: Record<ErrorSource, string> = {
  browser: 'the browser',
  staff_link: 'the browser',
  api: 'the API',
};

export function newErrorEmail({ group, webUrl, isLastOfTheHour }: NewErrorEmailArguments) {
  const lines = [
    `A new error appeared in ${WHERE_IT_CAME_FROM[group.source]}.`,
    '',
    `Message: ${group.message}`,
    `Screen: ${group.screen}`,
    `When: ${group.occurredAt.toISOString()}`,
    `App version: ${group.appVersion}`,
    '',
    `Open the Operator page: ${webUrl}/operator`,
  ];
  if (isLastOfTheHour) {
    lines.push(
      '',
      'This is the fifth of these emails in an hour. More new errors may be waiting on the Operator page.',
    );
  }
  return {
    subject: `Rota Ready: new error in ${WHERE_IT_CAME_FROM[group.source]}`,
    text: lines.join('\n'),
  };
}
