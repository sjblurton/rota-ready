import { z } from 'zod';
import { validationMessage } from '../system/validation.js';
import { venuePathSchema } from './venue.js';

export const ROLE_NAME_MAX_LENGTH = 50;
export const ROLE_LIMIT = 50;

export const roleNameSchema = z
  .string()
  .trim()
  .min(1, validationMessage.required)
  .max(ROLE_NAME_MAX_LENGTH, validationMessage.roleNameTooLong);

export const newRoleSchema = z.object({ name: roleNameSchema, departmentId: z.uuid().exactOptional() });

export type NewRole = z.output<typeof newRoleSchema>;

export const renameRoleSchema = z.object({ name: roleNameSchema });

export type RenameRole = z.output<typeof renameRoleSchema>;

export const mergeRoleSchema = z.object({ intoRoleId: z.uuid(validationMessage.required) });

export type MergeRole = z.output<typeof mergeRoleSchema>;

export const moveRoleSchema = z.object({ departmentId: z.uuid(validationMessage.required) });

export type MoveRole = z.output<typeof moveRoleSchema>;

export const roleSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  departmentId: z.uuid(),
});

export type Role = z.infer<typeof roleSchema>;

export const staffMemberRoleSchema = roleSchema.pick({ id: true, name: true });

export type StaffMemberRole = z.infer<typeof staffMemberRoleSchema>;

export const roleListSchema = z.array(roleSchema);

export const rolePathSchema = venuePathSchema.extend({ roleId: z.uuid() });

export function roleNameKey(name: string): string {
  return name.trim().toLowerCase();
}

const roleCollator = new Intl.Collator('en-GB', { sensitivity: 'base', numeric: true });

export function byRoleName(a: { name: string }, b: { name: string }): number {
  return roleCollator.compare(a.name, b.name);
}
