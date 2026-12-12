import {
  apiErrorCode,
  departmentSchema,
  validationMessage,
  type CloseDownTimeRequest,
  type NewDepartment,
  type RenameDepartment,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormSetError } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  addToDepartments,
  departmentPath,
  departmentsPath,
  removeDepartment,
  replaceDepartment,
} from '@/features/departments/queries/department-queries/department-queries';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPatch, apiPost, hasErrorCode } from '@/lib/api/api';

interface DepartmentNameForm {
  setError: UseFormSetError<{ name: string }>;
}

function useShowDepartmentError(form: DepartmentNameForm) {
  const { t } = useTranslation();
  return (error: Error) => {
    if (hasErrorCode(error, apiErrorCode.department_name_taken)) {
      form.setError('name', { message: validationMessage.departmentNameTaken });
    } else {
      toast.error(apiErrorMessage(t, error));
    }
  };
}

export function useAddDepartment(
  venueId: string,
  { form, onSuccess }: { form: DepartmentNameForm; onSuccess: () => void },
) {
  const queryClient = useQueryClient();
  const showError = useShowDepartmentError(form);
  return useMutation({
    mutationFn: async (request: NewDepartment) => {
      const department = await apiPost(departmentsPath(venueId), request, departmentSchema);
      await queryClient.query(openingHoursQuery({ venueId, departmentId: department.id }));
      return department;
    },
    onSuccess: (department, request) => {
      addToDepartments(queryClient, venueId, department, request);
      forgetRotas(queryClient, venueId);
      onSuccess();
    },
    onError: showError,
  });
}

export function useRenameDepartment(
  venueId: string,
  departmentId: string,
  { form, onSuccess }: { form: DepartmentNameForm; onSuccess: () => void },
) {
  const queryClient = useQueryClient();
  const showError = useShowDepartmentError(form);
  return useMutation({
    mutationFn: (request: RenameDepartment) =>
      apiPatch(departmentPath(venueId, departmentId), request, departmentSchema),
    onSuccess: (renamed) => {
      replaceDepartment(queryClient, venueId, renamed);
      onSuccess();
    },
    onError: showError,
  });
}

export function useSetCloseDownTime(venueId: string, departmentId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CloseDownTimeRequest) =>
      apiPatch(departmentPath(venueId, departmentId), request, departmentSchema),
    onSuccess: (updated) => {
      replaceDepartment(queryClient, venueId, updated);
      forgetRotas(queryClient, venueId);
    },
    onError: (error) => toast.error(apiErrorMessage(t, error)),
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

export function useArchiveDepartment(
  venueId: string,
  departmentId: string,
  { onSuccess, onRefused }: { onSuccess: () => void; onRefused: (refusal: Error) => void },
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost(`${departmentPath(venueId, departmentId)}/archive`, undefined, z.undefined()),
    onSuccess: () => {
      onSuccess();
      removeDepartment(queryClient, venueId, departmentId);
      forgetRotas(queryClient, venueId);
    },
    onError: (error) => {
      if (isArchiveRefusal(error)) onRefused(error);
      else toast.error(apiErrorMessage(t, error));
    },
  });
}
