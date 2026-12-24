import {
  apiErrorCode,
  departmentSchema,
  validationMessage,
  type CloseDownTimeRequest,
  type NewDepartment,
  type RenameDepartment,
} from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormSetError } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  addToDepartments,
  departmentPath,
  departmentsPath,
  removeDepartment,
  replaceDepartment,
  type DepartmentRef,
} from '@/features/departments/queries/department-queries/department-queries';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiPatch, apiPost, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

interface DepartmentNameForm {
  setError: UseFormSetError<{ name: string }>;
}

function useShowDepartmentError(form: DepartmentNameForm) {
  const { t } = useTranslation();
  return (error: Error) => {
    if (hasErrorCode(error, apiErrorCode.department_name_taken)) {
      form.setError('name', { message: validationMessage.departmentNameTaken });
    } else {
      toastApiError(t, error);
    }
  };
}

type CloseDownOptions = { onSuccess?: () => void };

type DepartmentNameOptions = { form: DepartmentNameForm; onSuccess: () => void };

export function useAddDepartment(venueId: string, { form, onSuccess }: DepartmentNameOptions) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const showError = useShowDepartmentError(form);
  return useMutation({
    mutationFn: (request: NewDepartment) => apiPost(departmentsPath(venueId), request, departmentSchema),
    onSuccess: async (department, request) => {
      const openingHours = openingHoursQuery({ venueId, departmentId: department.id });
      await queryClient.query(openingHours).catch((error: unknown) => {
        queryClient.removeQueries({ queryKey: openingHours.queryKey, exact: true });
        toastApiError(t, error);
      });
      addToDepartments(queryClient, { venueId, added: department, request });
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: showError,
  });
}

export function useRenameDepartment(
  { venueId, departmentId }: DepartmentRef,
  { form, onSuccess }: DepartmentNameOptions,
) {
  const queryClient = useQueryClient();
  const showError = useShowDepartmentError(form);
  return useMutation({
    mutationFn: (request: RenameDepartment) =>
      apiPatch(departmentPath({ venueId, departmentId }), request, departmentSchema),
    onSuccess: (renamed) => {
      replaceDepartment(queryClient, venueId, renamed);
      onSuccess();
    },
    onError: showError,
  });
}

function closeDownTimeMutationKey({ departmentId }: DepartmentRef) {
  return ['close-down-time-change', departmentId];
}

export function useIsSavingCloseDownTime(department: DepartmentRef) {
  return useIsMutating({ mutationKey: closeDownTimeMutationKey(department) }) > 0;
}

export function useSetCloseDownTime({ venueId, departmentId }: DepartmentRef, { onSuccess }: CloseDownOptions = {}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: closeDownTimeMutationKey({ venueId, departmentId }),
    mutationFn: (request: CloseDownTimeRequest) =>
      apiPatch(departmentPath({ venueId, departmentId }), request, departmentSchema),
    onSuccess: (updated) => {
      replaceDepartment(queryClient, venueId, updated);
      forgetRotas(queryClient, venueId);
      onSuccess?.();
    },
    onError: (error) => toastApiError(t, error),
  });
}

const archiveRefusals = [
  apiErrorCode.department_is_last,
  apiErrorCode.department_has_roles,
  apiErrorCode.department_has_upcoming_shifts,
] as const;

function isArchiveRefusal(error: Error) {
  return archiveRefusals.some((refusal) => hasErrorCode(error, refusal));
}

type UseArchiveDepartmentArguments = { onSuccess: () => void; onRefused?: (refusal: Error) => void };

export function useArchiveDepartment(
  { venueId, departmentId }: DepartmentRef,
  { onSuccess, onRefused }: UseArchiveDepartmentArguments,
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(`${departmentPath({ venueId, departmentId })}/archive`, undefined, z.undefined()),
    onSuccess: () => {
      onSuccess();
      removeDepartment(queryClient, { venueId, departmentId });
      forgetRotas(queryClient, venueId);
    },
    ...(onRefused && {
      onError: (error: Error) => {
        if (isArchiveRefusal(error)) {
          onRefused(error);
        } else {
          toastApiError(t, error);
        }
      },
    }),
  });
}
