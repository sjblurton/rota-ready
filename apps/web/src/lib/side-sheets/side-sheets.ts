import { createContext, use, useId, useRef, useState } from 'react';

export function useSideSheets() {
  const [openId, setOpenId] = useState<string>();
  const lastOpenedIdRef = useRef<string>(undefined);

  function open(id: string) {
    lastOpenedIdRef.current = id;
    setOpenId(id);
  }

  function close(id: string) {
    setOpenId((current) => (current === id ? undefined : current));
  }

  function wasReplaced(id: string | undefined) {
    return lastOpenedIdRef.current !== id;
  }

  return { openId, open, close, wasReplaced };
}

export const SideSheetsContext = createContext<ReturnType<typeof useSideSheets> | null>(null);

function useSideSheetsContext() {
  const sideSheets = use(SideSheetsContext);
  if (!sideSheets) {
    throw new Error('A side sheet needs a SideSheetsContext');
  }
  return sideSheets;
}

export function useSideSheet() {
  const id = useId();
  const sideSheets = useSideSheetsContext();

  function setOpen(isNextOpen: boolean) {
    if (isNextOpen) {
      sideSheets.open(id);
      return;
    }
    sideSheets.close(id);
  }

  return { open: sideSheets.openId === id, setOpen };
}

export function useSideSheetReplaced({ open }: { open: boolean }) {
  const { openId, wasReplaced } = useSideSheetsContext();
  const [ownId, setOwnId] = useState<string>();
  if (open && ownId !== openId) {
    setOwnId(openId);
  }
  return () => wasReplaced(ownId);
}
