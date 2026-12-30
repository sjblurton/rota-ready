import { z } from 'zod';
import { plainText } from './brief.ts';
import { SCREEN_SIZE, VERDICT } from './report.ts';

const listNumber = z.int().min(1);
const sentence = plainText.transform((text) => text.replaceAll(/\s+/g, ' '));
const point = { x: z.number(), y: z.number() };

export const noInput = z.object({});
export const clickInput = z.object(point);
export const scrollInput = z.object({ ...point, distance: z.number() });
export const typeInput = z.object({ text: z.string() });
export const pressInput = z.object({ key: z.string().min(1) });
export const chooseInput = z.object({ option: z.string().min(1) });
export const screenSizeInput = z.object({ size: z.enum(SCREEN_SIZE) });
export const screenInput = z.object({ screen: listNumber });
export const pictureInput = z.object({ picture: listNumber });

const isChecked = ({ verdict }: { verdict: string }) => verdict !== VERDICT.notChecked;

export const reportScreenInput = z
  .object({
    screen: listNumber,
    verdict: z.enum(VERDICT),
    purpose: z.string().trim().default(''),
    next_step: z.string().trim().default(''),
    notes: sentence,
  })
  .transform((report, context) => {
    const answerIn = (field: 'purpose' | 'next_step', written: string) => {
      if (!written && !isChecked(report)) {
        return '';
      }
      const parsed = sentence.safeParse(written);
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

export const reportPictureInput = z.object({ picture: listNumber, matches: z.boolean(), shows: sentence });
