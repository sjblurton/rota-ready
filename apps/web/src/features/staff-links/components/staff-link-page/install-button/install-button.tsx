import type { MouseEvent } from 'react';
import { useInstallPrompt } from '@/lib/install-prompt/install-prompt';
import { InstallGuideDialog } from './install-guide-dialog/install-guide-dialog';
import { InstallTrigger, type InstallTriggerLook } from './install-trigger/install-trigger';

export function InstallButton({ look }: { look: InstallTriggerLook }) {
  const showInstallPrompt = useInstallPrompt();

  function askTheBrowserInstead(event: MouseEvent) {
    if (!showInstallPrompt) {
      return;
    }
    event.preventDefault();
    void showInstallPrompt();
  }

  return (
    <InstallGuideDialog>
      <InstallTrigger look={look} onClick={askTheBrowserInstead} />
    </InstallGuideDialog>
  );
}
