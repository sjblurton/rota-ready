import { useRef, type KeyboardEvent } from 'react';

const SECOND_DIGIT_WITHIN_MS = 1500;
const LAST_HOUR = 23;

type TypedHour = { digit: string; timeBefore: string; typedAt: number };

type UseHourTypingArguments = { time: string; onType: (typed: { hour: string; timeBefore: string }) => void };

export function useHourTyping({ time, onType }: UseHourTypingArguments) {
  const firstDigit = useRef<TypedHour>(null);

  return function typeHour(event: KeyboardEvent<HTMLSelectElement>) {
    if (!/^\d$/.test(event.key) || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    event.preventDefault();
    const first = firstDigit.current;
    const isSecond =
      first !== null &&
      event.timeStamp - first.typedAt < SECOND_DIGIT_WITHIN_MS &&
      Number(first.digit + event.key) <= LAST_HOUR;
    const timeBefore = isSecond ? first.timeBefore : time;
    firstDigit.current = isSecond ? null : { digit: event.key, timeBefore, typedAt: event.timeStamp };
    const digits = isSecond ? first.digit + event.key : event.key;
    onType({ hour: digits.padStart(2, '0'), timeBefore });
  };
}
