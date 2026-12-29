import { useReloadOnRecovery } from './use-reload-on-recovery';
import { ApiStatusMessage } from '@/components/api-status-message/api-status-message';
import { useApiStatus } from '@/lib/api-status/api-status';

export function ApiStatusAlert() {
  const { outage, slow, loadingPageShown } = useApiStatus();
  useReloadOnRecovery();

  if (!outage && (!slow || loadingPageShown)) {
    return null;
  }

  return (
    <>
      <div aria-hidden className="h-24 [body:has([data-page-api-status])_&]:hidden" />
      <div className="pointer-events-none fixed inset-x-0 bottom-(--bottom-bar-height,0px) z-50 mx-auto max-w-app px-6 pb-4 sm:px-10 [body:has([data-dialog-api-status],[data-question-api-status],[data-page-api-status])_&]:hidden">
        <ApiStatusMessage />
      </div>
    </>
  );
}
