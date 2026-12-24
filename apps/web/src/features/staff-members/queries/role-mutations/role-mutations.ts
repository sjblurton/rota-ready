import {
  apiErrorCode,
  roleSchema,
  validationMessage,
  type MergeRole,
  type MoveRole,
  type NewRole,
  type RenameRole,
  type Role,
} from '@rota-ready/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import type { UseFormSetError } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { forgetRotas } from '@/features/rota/queries/rota-queries/rota-queries';
import {
  addToRoles,
  removeRoleEverywhere,
  replaceRoleEverywhere,
  rolePath,
  rolesPath,
  type RoleRef,
} from '@/features/staff-members/queries/role-queries/role-queries';
import {
  moveRoleShiftNeeds,
  removeRoleFromShiftNeeds,
} from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';
import { apiPatch, apiPost, hasErrorCode } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export interface RoleNameForm {
  setError: UseFormSetError<{ name: string }>;
}

function roleChangeMutationKey(roleId: string) {
  return ['role-change', roleId];
}

export function useIsChangingRole(roleId: string) {
  return useIsMutating({ mutationKey: roleChangeMutationKey(roleId) }) > 0;
}

export function useShowRoleError(form?: RoleNameForm) {
  const { t } = useTranslation();
  return (error: Error) => {
    if (form && hasErrorCode(error, apiErrorCode.role_name_taken)) {
      form.setError('name', { message: validationMessage.roleNameTaken });
    } else {
      toastApiError(t, error);
    }
  };
}

type UseAddRoleArguments = { form?: RoleNameForm; onSuccess?: (role: Role) => void };

export function useAddRole(venueId: string, { form, onSuccess }: UseAddRoleArguments) {
  const queryClient = useQueryClient();
  const showError = useShowRoleError(form);
  return useMutation({
    mutationFn: (newRole: NewRole) => apiPost(rolesPath(venueId), newRole, roleSchema),
    onSuccess: (role) => {
      addToRoles(queryClient, venueId, role);
      onSuccess?.(role);
    },
    onError: showError,
  });
}

type UseRenameRoleArguments = { form: RoleNameForm; onSuccess?: () => void };

export function useRenameRole({ venueId, roleId }: RoleRef, { form, onSuccess }: UseRenameRoleArguments) {
  const queryClient = useQueryClient();
  const showError = useShowRoleError(form);
  return useMutation({
    mutationKey: roleChangeMutationKey(roleId),
    mutationFn: (request: RenameRole) => apiPatch(rolePath({ venueId, roleId }), request, roleSchema),
    onSuccess: (renamed) => {
      replaceRoleEverywhere(queryClient, { venueId, replacedId: roleId, replacement: renamed });
      onSuccess?.();
    },
    onError: showError,
  });
}

function useReplaceRoleEverywhere({ venueId, roleId }: RoleRef) {
  const queryClient = useQueryClient();
  return (replacement: Role) => {
    replaceRoleEverywhere(queryClient, { venueId, replacedId: roleId, replacement });
    moveRoleShiftNeeds(queryClient, { venueId, fromRoleId: roleId, into: replacement });
    forgetRotas(queryClient, venueId);
  };
}

export function useMergeRole({ venueId, roleId }: RoleRef, { onSuccess }: { onSuccess: () => void }) {
  const replaceWith = useReplaceRoleEverywhere({ venueId, roleId });
  const showError = useShowRoleError();
  return useMutation({
    mutationKey: roleChangeMutationKey(roleId),
    mutationFn: (request: MergeRole) => apiPost(`${rolePath({ venueId, roleId })}/merge`, request, roleSchema),
    onSuccess: (kept) => {
      replaceWith(kept);
      onSuccess();
    },
    onError: showError,
  });
}

export function useMoveRole({ venueId, roleId }: RoleRef, { onSuccess }: { onSuccess?: () => void } = {}) {
  const replaceWith = useReplaceRoleEverywhere({ venueId, roleId });
  const showError = useShowRoleError();
  return useMutation({
    mutationKey: roleChangeMutationKey(roleId),
    mutationFn: (request: MoveRole) => apiPost(`${rolePath({ venueId, roleId })}/move`, request, roleSchema),
    onSuccess: (moved) => {
      replaceWith(moved);
      onSuccess?.();
    },
    onError: showError,
  });
}

type UseArchiveRoleArguments = { onSuccess: () => void; onUsualRole?: () => void };

export function useArchiveRole({ venueId, roleId }: RoleRef, { onSuccess, onUsualRole }: UseArchiveRoleArguments) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: roleChangeMutationKey(roleId),
    mutationFn: () => apiPost(`${rolePath({ venueId, roleId })}/archive`, undefined, z.undefined()),
    onSuccess: () => {
      onSuccess();
      removeRoleEverywhere(queryClient, { venueId, roleId });
      removeRoleFromShiftNeeds(queryClient, { venueId, roleId });
      forgetRotas(queryClient, venueId);
    },
    ...(onUsualRole && {
      onError: (error: Error) => {
        if (hasErrorCode(error, apiErrorCode.role_is_usual_role)) {
          onUsualRole();
        } else {
          toastApiError(t, error);
        }
      },
    }),
  });
}
