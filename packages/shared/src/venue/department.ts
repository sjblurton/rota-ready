import { z } from 'zod';
import { closeDownMinutesSchema, venuePathSchema } from './venue.js';
import { validationMessage } from '../system/validation.js';

export const DEPARTMENT_NAME_MAX_LENGTH = 50;
export const DEPARTMENT_LIMIT = 20;

export const departmentNameSchema = z
  .string()
  .trim()
  .min(1, validationMessage.required)
  .max(DEPARTMENT_NAME_MAX_LENGTH, validationMessage.departmentNameTooLong);

export const newDepartmentSchema = z.object({
  name: departmentNameSchema,
  currentDepartmentName: departmentNameSchema.exactOptional(),
  copyHoursFrom: z.uuid().exactOptional(),
});

export type NewDepartment = z.output<typeof newDepartmentSchema>;

export const renameDepartmentSchema = z.object({ name: departmentNameSchema });

export type RenameDepartment = z.output<typeof renameDepartmentSchema>;

export const updateDepartmentSchema = z
  .object({
    name: departmentNameSchema.exactOptional(),
    closeDownMinutes: closeDownMinutesSchema.exactOptional(),
  })
  .refine(({ name, closeDownMinutes }) => name !== undefined || closeDownMinutes !== undefined);

export type UpdateDepartment = z.output<typeof updateDepartmentSchema>;

export const departmentSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  closeDownMinutes: z.number().int(),
  canEdit: z.boolean().optional(),
});

export type Department = z.infer<typeof departmentSchema>;

export const departmentListSchema = z.array(departmentSchema);

export function departmentNameKey(name: string): string {
  return name.trim().toLowerCase();
}

export const departmentPathSchema = venuePathSchema.extend({ departmentId: z.uuid() });
