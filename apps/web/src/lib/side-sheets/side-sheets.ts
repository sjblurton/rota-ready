import { createContext, use, useId, useRef, useState } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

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

export function useSideSheetsContext() {
  const sideSheets = use(SideSheetsContext);
  if (!sideSheets) {
    throw new Error('A side sheet needs a SideSheetsContext');
  }
  return sideSheets;
}

export function useSideSheet() {
  const sheetId = useId();
  const sideSheets = useSideSheetsContext();
  const isPhone = usePhoneLayout();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  function setOpen(isNextOpen: boolean) {
    if (isPhone) {
      setIsDialogOpen(isNextOpen);
      return;
    }
    if (isNextOpen) {
      sideSheets.open(sheetId);
      return;
    }
    sideSheets.close(sheetId);
  }

  return { sheetId, open: isPhone ? isDialogOpen : sideSheets.openId === sheetId, setOpen };
}
