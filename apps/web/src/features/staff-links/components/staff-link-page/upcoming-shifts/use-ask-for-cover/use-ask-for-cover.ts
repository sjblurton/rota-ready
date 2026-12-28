import { useState } from 'react';
import type { AskedAbout } from '../ask-for-cover-dialog/ask-for-cover-dialog';

export function useAskForCover() {
  const [asked, setAsked] = useState<AskedAbout | null>(null);
  const [open, setOpen] = useState(false);

  function ask(about: AskedAbout) {
    setAsked(about);
    setOpen(true);
  }

  function close() {
    setOpen(false);
  }

  return { asked, open, ask, close };
}
