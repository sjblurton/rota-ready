import { useRef } from 'react';

export function useFormElement() {
  const formElement = useRef<HTMLFormElement>(null);

  function keepElement(element: HTMLFormElement | null) {
    formElement.current = element;
    return () => {
      formElement.current = null;
    };
  }

  function isAttached() {
    return formElement.current !== null;
  }

  return { keepElement, isAttached };
}
