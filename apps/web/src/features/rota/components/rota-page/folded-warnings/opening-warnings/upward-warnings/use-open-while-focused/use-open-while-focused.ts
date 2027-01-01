import { useState, type FocusEvent } from 'react';

export function useOpenWhileFocused() {
  const [isOpen, setIsOpen] = useState(false);

  function closeWhenFocusLeaves({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) {
    if (currentTarget.contains(relatedTarget)) {
      return;
    }
    setIsOpen(false);
  }

  return { isOpen, setIsOpen, focusProps: { tabIndex: -1, onBlur: closeWhenFocusLeaves } };
}
