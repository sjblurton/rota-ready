import { focusManager, onlineManager } from '@tanstack/react-query';

const USUAL_REFRESH_MS = 3000;

let doubtedAt = 0;

export function doubtShifts() {
  doubtedAt = Date.now();
}

export function shiftsDoubtedAt() {
  return doubtedAt;
}

focusManager.subscribe((isInView) => {
  if (isInView) {
    doubtShifts();
  }
});

onlineManager.subscribe((isOnline) => {
  if (!isOnline) {
    doubtShifts();
  }
});

type IsLateToConfirmArguments = { confirmedAt: number; doubtedAt: number; now: number };

export function isLateToConfirm({ confirmedAt, doubtedAt, now }: IsLateToConfirmArguments) {
  return confirmedAt < doubtedAt && now - doubtedAt >= USUAL_REFRESH_MS;
}
