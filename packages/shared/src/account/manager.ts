import { z } from 'zod';
import { venuePathSchema } from '../venue/venue.js';

export const departmentAccessLevelSchema = z.enum(['view', 'edit']);

export const departmentAccessLevel = departmentAccessLevelSchema.enum;

export type DepartmentAccessLevel = z.infer<typeof departmentAccessLevelSchema>;

export const departmentAccessChoiceSchema = z.enum(['none', ...departmentAccessLevelSchema.options]);

export const departmentAccessChoice = departmentAccessChoiceSchema.enum;

export type DepartmentAccessChoice = z.infer<typeof departmentAccessChoiceSchema>;

const managerAccessSchema = z.object({ departmentId: z.uuid(), level: departmentAccessLevelSchema });

export const managerSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  access: z.array(managerAccessSchema),
});

export type Manager = z.infer<typeof managerSchema>;

export const managerListSchema = z.array(managerSchema);

export const managerPathSchema = venuePathSchema.extend({ managerId: z.uuid() });

export const managerAccessPathSchema = managerPathSchema.extend({ departmentId: z.uuid() });

export const setManagerAccessRequestSchema = z.object({ level: departmentAccessChoiceSchema });

export type SetManagerAccessRequest = z.output<typeof setManagerAccessRequestSchema>;

export function accessChoiceOf(manager: Manager, departmentId: string): DepartmentAccessChoice {
  return manager.access.find((access) => access.departmentId === departmentId)?.level ?? departmentAccessChoice.none;
}
