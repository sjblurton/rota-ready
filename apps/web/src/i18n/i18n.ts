import {
  ASK_QUESTION_MAX_LENGTH,
  CLOSE_DOWN_MAX_MINUTES,
  DEPARTMENT_LIMIT,
  DRAFT_INSTRUCTIONS_MAX_LENGTH,
  DEPARTMENT_NAME_MAX_LENGTH,
  DECLINE_REASON_MAX_LENGTH,
  MAX_SHIFT_HOURS,
  SHIFT_NOTES_MAX_LENGTH,
  STAFF_MEMBER_NAME_MAX_LENGTH,
  ROLE_NAME_MAX_LENGTH,
  ROLE_LIMIT,
  SPECIAL_DAY_NOTE_MAX_LENGTH,
  STAFF_MEMBER_NOTE_MAX_LENGTH,
  UNAVAILABLE_DATE_NOTE_MAX_LENGTH,
  SHIFT_NEED_HEADCOUNT_LIMIT,
  VENUE_NAME_MAX_LENGTH,
  WEEKLY_HOURS_MAX,
} from '@rota-ready/shared';
import i18n, { type Resource } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import { pseudoLocalise } from './pseudo';

const resources: Resource = { en: { translation: en } };
let lng = 'en';
const pageQueryString = 'location' in globalThis ? globalThis.location.search : '';

if (
  (import.meta.env.DEV || import.meta.env.VITE_PSEUDO_LOCALE === 'true') &&
  new URLSearchParams(pageQueryString).get('lng') === 'pseudo'
) {
  resources.pseudo = { translation: pseudoLocalise(en) };
  lng = 'pseudo';
}

await i18n.use(initReactI18next).init({
  lng,
  fallbackLng: 'en',
  resources,
  interpolation: {
    escapeValue: false,
    defaultVariables: {
      venueNameMaxLength: VENUE_NAME_MAX_LENGTH,
      maxShiftHours: MAX_SHIFT_HOURS,
      staffMemberNameMaxLength: STAFF_MEMBER_NAME_MAX_LENGTH,
      roleNameMaxLength: ROLE_NAME_MAX_LENGTH,
      roleLimit: ROLE_LIMIT,
      departmentNameMaxLength: DEPARTMENT_NAME_MAX_LENGTH,
      departmentLimit: DEPARTMENT_LIMIT,
      declineReasonMaxLength: DECLINE_REASON_MAX_LENGTH,
      shiftNotesMaxLength: SHIFT_NOTES_MAX_LENGTH,
      askQuestionMaxLength: ASK_QUESTION_MAX_LENGTH,
      draftInstructionsMaxLength: DRAFT_INSTRUCTIONS_MAX_LENGTH,
      closeDownMaxMinutes: CLOSE_DOWN_MAX_MINUTES,
      specialDayNoteMaxLength: SPECIAL_DAY_NOTE_MAX_LENGTH,
      staffMemberNoteMaxLength: STAFF_MEMBER_NOTE_MAX_LENGTH,
      weeklyHoursMax: WEEKLY_HOURS_MAX,
      unavailableDateNoteMaxLength: UNAVAILABLE_DATE_NOTE_MAX_LENGTH,
      shiftNeedHeadcountLimit: SHIFT_NEED_HEADCOUNT_LIMIT,
    },
  },
});

export { i18n };
