import { readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const CODE = [
  /`/,
  /\b(?:apps|packages|src|e2e)\//,
  /[\w-]\.(?:tsx?|mjs|cjs|jsx|json|css|md|png|gif|prisma|sql|ya?ml|sh)\b/i,
  /\b(?!iPhone\b|iPad\b|iOS\b|WhatsApp\b)(?:[a-z]+|[A-Z][a-z]+)[A-Z]\w*/,
  /\b[a-z0-9]+_[a-z0-9_]+\b/,
  /<\/?[A-Za-z]|=>|\w\(\)/,
];

export function codeIn(text: string) {
  const match = CODE.map((pattern) => pattern.exec(text)).find(Boolean);
  return match?.[0] ?? null;
}

const plainText = z
  .string()
  .trim()
  .min(1)
  .superRefine((text, context) => {
    const found = codeIn(text);
    if (found) {
      context.addIssue({
        code: 'custom',
        message: `"${found}" is a file name or code. Say what a person sees instead.`,
      });
    }
  });

const ticketNumber = z.string().regex(/^\d+$/);
const screenSchema = z.strictObject({ screen: plainText, wants: plainText });
const pictureSchema = z.strictObject({ file: z.string(), step: plainText });

const briefSchema = z.strictObject({
  seed: ticketNumber.optional(),
  screens: z.array(screenSchema).default([]),
  pictures: z.array(pictureSchema).default([]),
});

export type Brief = z.infer<typeof briefSchema>;

export function readBrief(file: string): Brief {
  const brief = briefSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const folder = path.dirname(file);
  const pictures = brief.pictures.map((picture) => ({ ...picture, file: path.resolve(folder, picture.file) }));
  return { ...brief, pictures };
}

const DEV_EMAIL = 'dev@seeded.com';

const ticketEmail = (seed: string) => `${seed}@seeded.com`;

export function operatorEmails(seed: Brief['seed']) {
  return [DEV_EMAIL, ...(seed ? [ticketEmail(seed)] : [])].join(',');
}

export function briefMessage({ seed, screens, pictures }: Brief) {
  const email = seed ? ticketEmail(seed) : DEV_EMAIL;
  return [
    `Sign in with the email ${email} and the password seeded.`,
    '',
    'Screens to look at:',
    ...screens.map(({ screen, wants }, index) => `${index + 1}. ${screen}. You want to: ${wants}`),
    ...(screens.length === 0 ? ['None.'] : []),
    '',
    `Pictures to check: ${pictures.length}.`,
  ].join('\n');
}
