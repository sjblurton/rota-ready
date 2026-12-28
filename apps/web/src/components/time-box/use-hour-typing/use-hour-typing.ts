import { useRef, type KeyboardEvent } from 'react';

const NEXT_DIGIT_WITHIN_MS = 1500;
const LARGEST_TENS_DIGIT = 2;
const KEYS_THAT_CHOOSE_ANOTHER_HOUR = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Escape',
]);

type HeldDigit = { digit: string; wait: ReturnType<typeof setTimeout> };

export function useHourTyping(onHour: (hour: string) => void) {
  const held = useRef<HeldDigit>(null);
  const hourTypedAt = useRef(-Infinity);

  function takeHeldDigit() {
    const first = held.current;
    held.current = null;
    clearTimeout(first?.wait);
    return first?.digit;
  }

  function save() {
    const digit = takeHeldDigit();
    hourTypedAt.current = -Infinity;
    if (digit !== undefined) {
      onHour(digit.padStart(2, '0'));
    }
  }

  function discard() {
    takeHeldDigit();
    hourTypedAt.current = -Infinity;
  }

  function typeDigit(digit: string, typedAt: number) {
    if (typedAt - hourTypedAt.current < NEXT_DIGIT_WITHIN_MS) {
      hourTypedAt.current = typedAt;
      return;
    }
    const first = takeHeldDigit();
    if (first === undefined && Number(digit) <= LARGEST_TENS_DIGIT) {
      held.current = { digit, wait: setTimeout(save, NEXT_DIGIT_WITHIN_MS) };
      return;
    }
    hourTypedAt.current = typedAt;
    onHour(`${first ?? ''}${digit}`.padStart(2, '0'));
  }

  function type(event: KeyboardEvent<HTMLSelectElement>) {
    if (event.key === 'Enter') {
      save();
      return;
    }
    if (KEYS_THAT_CHOOSE_ANOTHER_HOUR.has(event.key)) {
      discard();
      return;
    }
    if (!/^\d$/.test(event.key) || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    event.preventDefault();
    typeDigit(event.key, event.timeStamp);
  }

  return { type, save, discard };
}
