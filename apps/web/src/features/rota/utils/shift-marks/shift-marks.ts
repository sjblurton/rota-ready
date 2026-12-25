import type { ParseKeys } from 'i18next';
import {
  Check,
  FileText,
  Hand,
  MessageSquareOff,
  Pencil,
  Sparkles,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';

type ShiftMarkName = 'needsCover' | 'notSeen' | 'noReply' | 'changed' | 'note' | 'seen' | 'drafted' | 'warning';

type ShiftMark = { icon: LucideIcon; words: ParseKeys };

export const shiftMarks = {
  needsCover: { icon: Hand, words: 'shiftResponse.needsCover' },
  notSeen: { icon: MessageSquareOff, words: 'rota.editShift.marks.notSeen' },
  noReply: { icon: MessageSquareOff, words: 'shiftResponse.noReply' },
  changed: { icon: Pencil, words: 'rota.phone.notSent' },
  note: { icon: FileText, words: 'rota.editShift.marks.note' },
  seen: { icon: Check, words: 'shiftResponse.confirmed' },
  drafted: { icon: Sparkles, words: 'rota.draft.draftedBadge' },
  warning: { icon: TriangleAlert, words: 'rota.shiftMarkKey.warning' },
} as const satisfies Record<ShiftMarkName, ShiftMark>;
