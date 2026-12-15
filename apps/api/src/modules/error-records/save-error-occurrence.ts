import { DATA_RETENTION_DAYS } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { withoutEmailAddresses } from './error-text.js';
import {
  addErrorOccurrence,
  deleteGroupsQuietSince,
  deleteOccurrencesOlderThan,
  type Occurrence,
} from './error-records-data.js';

const OLD_OCCURRENCES_DELETED_PER_SAVE = 50;
const QUIET_GROUPS_DELETED_PER_SAVE = 10;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export async function saveErrorOccurrence(tx: DbClient, occurrence: Occurrence) {
  const cutoff = new Date(occurrence.occurredAt.getTime() - DATA_RETENTION_DAYS * MILLISECONDS_PER_DAY);
  await addErrorOccurrence(tx, {
    ...occurrence,
    message: withoutEmailAddresses(occurrence.message),
    stack: withoutEmailAddresses(occurrence.stack),
  });
  await deleteOccurrencesOlderThan(tx, cutoff, OLD_OCCURRENCES_DELETED_PER_SAVE);
  await deleteGroupsQuietSince(tx, cutoff, QUIET_GROUPS_DELETED_PER_SAVE);
}
