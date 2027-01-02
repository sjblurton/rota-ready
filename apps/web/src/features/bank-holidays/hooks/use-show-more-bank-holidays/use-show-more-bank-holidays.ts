import type { BankHolidays } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

const MORE_EACH_PRESS = 3;

export function useShowMoreBankHolidays<List extends HTMLElement>({ area, upcoming, later }: BankHolidays) {
  const [asked, setAsked] = useState({ area, count: 0 });
  const listRef = useRef<List>(null);
  if (asked.area !== area) {
    setAsked({ area, count: 0 });
  }
  const shown = [...upcoming, ...later.slice(0, asked.count)];

  function showMore() {
    const rowsBefore = listRef.current?.children.length ?? 0;
    flushSync(() => setAsked((old) => ({ ...old, count: old.count + MORE_EACH_PRESS })));
    if (listRef.current?.children.length === upcoming.length + later.length) {
      focusRow(rowsBefore);
    }
  }

  function focusRow(index: number) {
    const row = listRef.current?.children[index];
    if (!(row instanceof HTMLElement)) {
      return;
    }
    row.tabIndex = -1;
    row.focus({ preventScroll: true });
  }

  return { shown, hasMore: asked.count < later.length, listRef, showMore };
}
