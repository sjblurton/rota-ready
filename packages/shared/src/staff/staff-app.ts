import { z } from 'zod';

export const staffAppSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  letters: z.string(),
});

export type StaffApp = z.infer<typeof staffAppSchema>;

export const staffAppPathSchema = z.object({ staffMemberId: z.uuid() });

const appManifestIconSchema = z.object({
  src: z.string(),
  sizes: z.string(),
  type: z.string(),
  purpose: z.enum(['any', 'maskable']),
});

export const appManifestSchema = z.object({
  id: z.string(),
  start_url: z.string(),
  scope: z.string(),
  name: z.string(),
  short_name: z.string(),
  lang: z.string(),
  display: z.literal('standalone'),
  background_color: z.string(),
  theme_color: z.string(),
  icons: z.array(appManifestIconSchema),
});
