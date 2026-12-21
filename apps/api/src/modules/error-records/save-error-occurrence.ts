import { DATA_RETENTION_DAYS } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { withoutChangingValues, withoutEmailAddresses } from './error-text.js';
import type { NewErrorGroup } from '#src/modules/error-records/new-error-alert/new-error-email.js';
import {
  addErrorOccurrence,
  deleteGroupsQuietSince,
  deleteOccurrencesOlderThan,
  type Occurrence,
} from './error-records-data.js';

const OLD_OCCURRENCES_DELETED_PER_SAVE = 50;
const QUIET_GROUPS_DELETED_PER_SAVE = 10;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export async function saveErrorOccurrence(tx: DbClient, occurrence: Occurrence): Promise<NewErrorGroup | null> {
  const cutoff = new Date(occurrence.occurredAt.getTime() - DATA_RETENTION_DAYS * MILLISECONDS_PER_DAY);
  const messageBeforeValuesWereReplaced = withoutEmailAddresses(occurrence.message);
  const message = withoutChangingValues(messageBeforeValuesWereReplaced);
  const { isNewGroup, groupMessage } = await addErrorOccurrence(tx, {
    occurrence: { ...occurrence, message, stack: withoutEmailAddresses(occurrence.stack) },
    messageBeforeValuesWereReplaced,
  });
  await deleteOccurrencesOlderThan(tx, cutoff, OLD_OCCURRENCES_DELETED_PER_SAVE);
  await deleteGroupsQuietSince(tx, cutoff, QUIET_GROUPS_DELETED_PER_SAVE);
  if (!isNewGroup) {
    return null;
  }
  const { source, screen, appVersion, occurredAt } = occurrence;
  return { source, message: groupMessage, screen, appVersion, occurredAt };
}
