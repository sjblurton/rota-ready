import { z } from 'zod';
import { validationMessage } from './validation.js';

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
});

export type NewDepartment = z.output<typeof newDepartmentSchema>;

export const renameDepartmentSchema = z.object({ name: departmentNameSchema });

export type RenameDepartment = z.output<typeof renameDepartmentSchema>;

export const departmentSchema = z.object({
  id: z.uuid(),
  name: z.string(),
});

export type Department = z.infer<typeof departmentSchema>;

export const departmentListSchema = z.array(departmentSchema);

export function departmentNameKey(name: string): string {
  return name.trim().toLowerCase();
}
