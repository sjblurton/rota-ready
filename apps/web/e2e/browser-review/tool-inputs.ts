import { z } from 'zod';
import { plainText } from './brief.ts';
import { RESULT, SCREEN_SIZE, SEVERITY, VERDICT, WHY } from './report.ts';

const listNumber = z.int().min(1);
const LONGEST_PROBLEM = 200;

const problemSentence = plainText.pipe(z.string().max(LONGEST_PROBLEM, 'Say it in one short sentence.'));
const steps = z.array(plainText).min(2, 'Give the steps: where to start, what to press and what is seen.');
const size = z.enum(SCREEN_SIZE);
const point = { x: z.number(), y: z.number() };

export const noInput = z.object({});
export const clickInput = z.object({ ...point, expecting: z.string().optional() });
export const scrollInput = z.object({ ...point, distance: z.number() });
export const typeInput = z.object({ text: z.string() });
export const pressInput = z.object({ key: z.string().min(1) });
export const chooseInput = z.object({ option: z.string().min(1) });
export const screenSizeInput = z.object({ size });
export const screenInput = z.object({ screen: listNumber });
export const pictureInput = z.object({ picture: listNumber });

const isChecked = ({ verdict }: { verdict: string }) => verdict !== VERDICT.notChecked;

export const reportScreenInput = z
  .object({
    screen: listNumber,
    verdict: z.enum(VERDICT),
    purpose: z.string().trim().default(''),
    next_step: z.string().trim().default(''),
    notes: plainText,
  })
  .transform((report, context) => {
    const answerIn = (field: 'purpose' | 'next_step', written: string) => {
      if (!written && !isChecked(report)) {
        return '';
      }
      const parsed = plainText.safeParse(written);
      if (!parsed.success) {
        context.addIssue({ code: 'custom', path: [field], message: z.prettifyError(parsed.error) });
        return '';
      }
      return parsed.data;
    };
    const { screen, verdict, notes } = report;
    return {
      screen,
      verdict,
      notes,
      purpose: answerIn('purpose', report.purpose),
      nextStep: answerIn('next_step', report.next_step),
    };
  });

export const reportProblemInput = z
  .object({
    screen: listNumber,
    size,
    why: z.enum(WHY),
    criterion: listNumber.optional(),
    sentence: problemSentence,
    picture: listNumber,
    steps,
  })
  .transform((problem) => ({
    ...problem,
    severity: problem.why === WHY.easeOfUse ? SEVERITY.small : SEVERITY.worthFixing,
  }));

export const reportCriterionInput = z.object({
  criterion: listNumber,
  result: z.enum(RESULT),
  saw: plainText,
  withdraw_problem: z.boolean().default(false),
});

const wrongPicture = z.object({ sentence: problemSentence, size, steps });

export const reportPictureInput = z
  .object({
    picture: listNumber,
    shows: plainText,
    matches: z.boolean(),
    sentence: z.string().optional(),
    size: size.optional(),
    steps: z.array(z.string()).optional(),
  })
  .transform(({ picture, shows, matches, ...wrong }, context) => {
    if (matches) {
      return { picture, shows };
    }
    const parsed = wrongPicture.safeParse(wrong);
    if (!parsed.success) {
      context.addIssue({ code: 'custom', message: z.prettifyError(parsed.error) });
      return z.NEVER;
    }
    return { picture, shows, problem: parsed.data };
  });
