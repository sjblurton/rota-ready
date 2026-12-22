import { identityOf } from './phone-test-processes.mjs';
import { readAllRecords } from './phone-test-records.mjs';

function isRunning(record) {
  return record.processes.some(
    ({ pid, identity }) => pid !== undefined && identity !== undefined && identityOf(pid) === identity,
  );
}

export function runningOtherPr({ stateDir, pr }) {
  return readAllRecords({ stateDir }).find((record) => String(record.pr) !== String(pr) && isRunning(record))?.pr;
}
