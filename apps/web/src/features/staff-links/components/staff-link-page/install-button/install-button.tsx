import { useInstallPrompt } from '@/lib/install-prompt/install-prompt';
import { InstallTrigger, type InstallTriggerLook } from './install-trigger/install-trigger';
import { IphoneGuideDialog } from './iphone-guide-dialog/iphone-guide-dialog';

export function InstallButton({ look }: { look: InstallTriggerLook }) {
  const showInstallPrompt = useInstallPrompt();

  if (!showInstallPrompt) {
    return (
      <IphoneGuideDialog>
        <InstallTrigger look={look} />
      </IphoneGuideDialog>
    );
  }

  return <InstallTrigger look={look} onClick={() => void showInstallPrompt()} />;
}
