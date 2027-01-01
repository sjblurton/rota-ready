import { unavailableTime, type UnavailableEveryWeekForm, type UnavailableEveryWeekRequest } from '@rota-ready/shared';
import { useController, type Control } from 'react-hook-form';

export type StartsAtArguments = {
  time: 'after' | 'between';
  control: Control<UnavailableEveryWeekForm, unknown, UnavailableEveryWeekRequest>;
  onPick: (startsAt: string) => void;
};

function startsAtMarkOf(time: StartsAtArguments['time']) {
  return (option: string) => (option === '00:00' && time === unavailableTime.after ? 'blocked' : 'free');
}

export function useStartsAtField({ time, control, onPick }: StartsAtArguments) {
  const { field, fieldState } = useController({ control, name: 'startsAt' });

  function onChange(picked: string) {
    field.onChange(picked);
    onPick(picked);
  }

  return {
    field: { ...field, value: field.value ?? '', onChange },
    error: fieldState.error,
    markOf: startsAtMarkOf(time),
  };
}
