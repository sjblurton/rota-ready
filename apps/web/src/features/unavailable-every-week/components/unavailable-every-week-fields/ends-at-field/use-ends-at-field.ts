import { unavailableTime, type UnavailableEveryWeekForm, type UnavailableEveryWeekRequest } from '@rota-ready/shared';
import { useController, useWatch, type Control } from 'react-hook-form';

export type EndsAtArguments = {
  time: 'before' | 'between';
  control: Control<UnavailableEveryWeekForm, unknown, UnavailableEveryWeekRequest>;
};

function endsAtMarkOf(time: EndsAtArguments['time'], startsAt: string) {
  return (option: string) => {
    const isOffered = time === unavailableTime.between ? !startsAt || option > startsAt : option !== '00:00';
    return isOffered ? 'free' : 'blocked';
  };
}

export function useEndsAtField({ time, control }: EndsAtArguments) {
  const startsAt = useWatch({ control, name: 'startsAt' });
  const { field, fieldState } = useController({ control, name: 'endsAt' });
  return {
    field: { ...field, value: field.value ?? '' },
    error: fieldState.error,
    markOf: endsAtMarkOf(time, startsAt ?? ''),
  };
}
