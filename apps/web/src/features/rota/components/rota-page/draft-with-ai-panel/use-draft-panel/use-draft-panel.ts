import { draftRequestSchema, type DraftRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  draftStatus,
  type DraftWithAiControls,
} from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { draftAllowanceQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useClearDraftedShifts } from './use-clear-drafted-shifts/use-clear-drafted-shifts';
import { useDraftShortfalls } from './use-draft-shortfalls/use-draft-shortfalls';

export function useDraftPanel(
  rotaRef: RotaRef,
  { state, draft, stop, retry, checkShortfalls, beforeClearingShifts }: DraftWithAiControls,
) {
  const form = useForm({ resolver: zodResolver(draftRequestSchema), defaultValues: { instructions: '' } });
  const isPhone = usePhoneLayout();

  function focusInstructions() {
    if (isPhone) {
      return;
    }
    form.setFocus('instructions');
  }

  const cleared = useClearDraftedShifts(rotaRef, { beforeClearingShifts, focusWhenButtonGoes: focusInstructions });
  const shortfalls = useDraftShortfalls(rotaRef, state);
  const { data: allowance } = useQuery(draftAllowanceQuery(rotaRef));

  function onSubmit(request: DraftRequest) {
    cleared.forgetRemoved();
    draft(request);
    focusInstructions();
  }

  function onStop() {
    stop();
    focusInstructions();
  }

  function onRetry() {
    cleared.forgetRemoved();
    retry();
    focusInstructions();
  }

  function onCheckShortfalls() {
    void checkShortfalls();
  }

  const hasReadEnded = 'spokenUnmet' in state && state.spokenUnmet !== undefined;

  return {
    register: form.register,
    error: form.formState.errors.instructions,
    handleSubmit: form.handleSubmit(onSubmit),
    onStop,
    onRetry,
    onCheckShortfalls,
    canCheckShortfallsAgain: shortfalls === null && hasReadEnded && !state.areShiftsCleared,
    isDrafting: state.status === draftStatus.drafting,
    cleared,
    shortfalls,
    allowance,
  };
}
