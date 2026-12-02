import {
  apiErrorCode,
  departmentSchema,
  validationMessage,
  type NewDepartment,
  type RenameDepartment,
} from '@rota-ready/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormSetError } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  addToDepartments,
  departmentPath,
  departmentsPath,
  replaceDepartment,
} from '@/features/departments/department-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { apiPatch, apiPost, hasErrorCode } from '@/lib/api';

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
    mutationFn: (request: NewDepartment) => apiPost(departmentsPath(venueId), request, departmentSchema),
    onSuccess: (department, request) => {
      addToDepartments(queryClient, venueId, department, request);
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
