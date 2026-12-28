import type { ElementReferences } from '@/lib/use-element-references/use-element-references';
import { coverRequestButtonId, coverRequestsId, weekHeadingId } from '../focus-target-ids/focus-target-ids';

export function focusCoverRequests(focusTargets: ElementReferences, shiftId: string | undefined) {
  if (shiftId && focusTargets.focus(coverRequestButtonId(shiftId))) {
    return;
  }
  const first = focusTargets.find(coverRequestsId)?.querySelector('button');
  if (first) {
    first.focus();
    return;
  }
  focusTargets.focus(weekHeadingId);
}
