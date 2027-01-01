import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const CODE = [
  /`/,
  /\b(?:apps|packages|src|e2e)\//,
  /[\w-]\.(?:tsx?|mjs|cjs|jsx|json|css|md|png|jpe?g|webp|gif|prisma|sql|ya?ml|sh)\b/i,
  /\b(?!iPhone\b|iPad\b|iOS\b|WhatsApp\b)(?:[a-z]+|[A-Z][a-z]+)[A-Z]\w*/,
  /\b[a-z0-9]+_[a-z0-9_]+\b/,
  /<\/?[A-Za-z]|=>|\w\(\)/,
];

export function codeIn(text: string) {
  const match = CODE.map((pattern) => pattern.exec(text)).find(Boolean);
  return match?.[0] ?? null;
}

export const PICTURE_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
} as const;

export type PictureType = (typeof PICTURE_TYPES)[keyof typeof PICTURE_TYPES];

const isPictureExtension = (extension: string): extension is keyof typeof PICTURE_TYPES =>
  Object.hasOwn(PICTURE_TYPES, extension);

export function pictureType(file: string) {
  const extension = path.extname(file).toLowerCase();
  return isPictureExtension(extension) ? PICTURE_TYPES[extension] : null;
}

export const plainText = z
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
  })
  .transform((text) => text.replaceAll(/\s+/g, ' '));

const ticketNumber = z.string().regex(/^\d+$/);
const screenSchema = z.strictObject({ screen: plainText, wants: plainText });
const pictureFile = z.string().refine((file) => pictureType(file) !== null, {
  error: `A picture must be one of: ${Object.keys(PICTURE_TYPES).join(', ')}.`,
});
const pictureSchema = z.strictObject({ file: pictureFile, step: plainText });

export const LOOK = { full: 'full test', quick: 'quick look' } as const;

const NO_CRITERIA = `The brief no longer takes criteria: code-review checks them before this review. Say "look": "${LOOK.full}" or "${LOOK.quick}".`;

const briefSchema = z
  .strictObject({
    title: plainText.default('Browser review'),
    seed: ticketNumber.optional(),
    screens: z.array(screenSchema).default([]),
    pictures: z.array(pictureSchema).default([]),
    look: z.enum(LOOK),
    criteria: z.never({ error: NO_CRITERIA }).optional(),
  })
  .refine(({ screens, look }) => look !== LOOK.full || screens.length > 0, {
    error: 'A full test needs a screen to try and break.',
  });

export type Brief = z.infer<typeof briefSchema>;

export function readBrief(file: string): Brief {
  const brief = briefSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const folder = path.dirname(file);
  const pictures = brief.pictures.map((picture) => ({ ...picture, file: path.resolve(folder, picture.file) }));
  const missing = pictures.find((picture) => !statSync(picture.file, { throwIfNoEntry: false })?.isFile());
  if (missing) {
    throw new Error(`There is no picture file at ${missing.file}.`);
  }
  return { ...brief, pictures };
}

const DEV_EMAIL = 'dev@seeded.com';

const ticketEmail = (seed: string) => `${seed}@seeded.com`;

const FULL_TEST = 'This is a full test. Try every screen first. When each one is reported, call start_breaking.';

export function operatorEmails(seed: Brief['seed']) {
  return [DEV_EMAIL, ...(seed ? [ticketEmail(seed)] : [])].join(',');
}

function picturesToCheck(count: number) {
  if (count === 0) {
    return 'There are no pictures to check.';
  }
  if (count === 1) {
    return 'There is 1 picture to check, numbered 1.';
  }
  return `There are ${count} pictures to check, numbered 1 to ${count}. Check every one.`;
}

export function briefMessage({ seed, screens, pictures, look }: Brief) {
  const email = seed ? ticketEmail(seed) : DEV_EMAIL;
  return [
    `Sign in with the email ${email} and the password seeded.`,
    '',
    'Screens to look at:',
    ...screens.map(({ screen, wants }, index) => `${index + 1}. ${screen}. You want to: ${wants}`),
    ...(screens.length === 0 ? ['None.'] : []),
    '',
    picturesToCheck(pictures.length),
    ...(look === LOOK.full ? ['', FULL_TEST] : []),
  ].join('\n');
}
