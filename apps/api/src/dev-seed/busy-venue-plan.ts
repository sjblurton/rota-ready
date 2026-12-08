import type { StaffMemberHours } from '@rota-ready/shared';

export const TIME_ZONE = 'Europe/London';
export const UNTIL_CLOSE = 'close';
export const MONDAY = 0;
export const TUESDAY = 1;
export const WEDNESDAY = 2;
export const THURSDAY = 3;
export const FRIDAY = 4;
export const SATURDAY = 5;
export const SUNDAY = 6;

export type PlannedShift = [day: number, startTime: string, endTime: string, role?: string];

export interface PlannedStaffMember {
  name: string;
  email: string;
  phone: string | null;
  usualRole: string;
  otherRoles?: string[];
  hours?: StaffMemberHours;
  shifts: PlannedShift[];
}

export const KITCHEN_ROLES = ['Head Chef', 'Chef', 'Kitchen Porter'];
export const BAR_ROLES = ['Bar Manager', 'Bartender', 'Glass Collector'];

export const STAFF: PlannedStaffMember[] = [
  {
    name: 'Priya Shah',
    email: 'priya@example.com',
    phone: '07700 900101',
    usualRole: 'Head Chef',
    hours: { targetHours: 40, maximumHours: 48 },
    shifts: [TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY].map((day) => [day, '11:00', '19:00']),
  },
  {
    name: 'Tom Okafor',
    email: 'tom@example.com',
    phone: '07700 900102',
    usualRole: 'Chef',
    otherRoles: ['Head Chef'],
    hours: { targetHours: 35, maximumHours: 45 },
    shifts: [WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY].map((day) => [day, '14:00', UNTIL_CLOSE]),
  },
  {
    name: 'Ellie Ward',
    email: 'ellie@example.com',
    phone: null,
    usualRole: 'Chef',
    hours: { targetHours: 20, maximumHours: 30 },
    shifts: [
      [TUESDAY, '14:00', UNTIL_CLOSE],
      [FRIDAY, '11:00', '17:00'],
      [SUNDAY, '11:00', '19:00'],
    ],
  },
  {
    name: 'Marek Nowak',
    email: 'marek@example.com',
    phone: '07700 900104',
    usualRole: 'Kitchen Porter',
    hours: { targetHours: 30, maximumHours: 40 },
    shifts: [TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY].map((day) => [day, '17:00', UNTIL_CLOSE]),
  },
  {
    name: 'Dan Price',
    email: 'dan@example.com',
    phone: null,
    usualRole: 'Kitchen Porter',
    hours: { targetHours: 15, maximumHours: 20 },
    shifts: [
      [FRIDAY, '11:00', '16:00'],
      [SATURDAY, '11:00', '16:00'],
      [SUNDAY, '12:00', UNTIL_CLOSE],
    ],
  },
  {
    name: 'Sam Jones',
    email: 'sam@example.com',
    phone: '07700 900106',
    usualRole: 'Bar Manager',
    hours: { targetHours: 40, maximumHours: 45 },
    shifts: [
      ...[MONDAY, TUESDAY, WEDNESDAY, THURSDAY].map((day): PlannedShift => [day, '11:30', '20:00']),
      [FRIDAY, '16:00', UNTIL_CLOSE],
      [SATURDAY, '16:00', UNTIL_CLOSE],
      [SUNDAY, '14:00', '20:00'],
    ],
  },
  {
    name: 'Jo Bloggs',
    email: 'jo@example.com',
    phone: '07700 900107',
    usualRole: 'Bartender',
    hours: { targetHours: 20, maximumHours: 30 },
    shifts: [
      [WEDNESDAY, '17:00', UNTIL_CLOSE],
      [FRIDAY, '18:00', UNTIL_CLOSE],
      [SATURDAY, '18:00', UNTIL_CLOSE],
      [SUNDAY, '12:00', '18:00'],
    ],
  },
  {
    name: 'Aisha Khan',
    email: 'aisha@example.com',
    phone: '07700 900108',
    usualRole: 'Bartender',
    hours: { targetHours: 16, maximumHours: 24 },
    shifts: [
      [MONDAY, '12:00', '18:00'],
      [TUESDAY, '12:00', '18:00'],
      [SATURDAY, '12:00', '18:00'],
    ],
  },
  {
    name: 'Liam Byrne',
    email: 'liam@example.com',
    phone: null,
    usualRole: 'Bartender',
    hours: { targetHours: 24, maximumHours: 32 },
    shifts: [
      [THURSDAY, '17:00', UNTIL_CLOSE],
      [FRIDAY, '20:00', '02:00'],
      [SATURDAY, '20:00', '02:00'],
      [SUNDAY, '12:00', '18:00'],
    ],
  },
  {
    name: 'Grace Lee',
    email: 'grace@example.com',
    phone: '07700 900110',
    usualRole: 'Bartender',
    hours: { targetHours: 16, maximumHours: 24 },
    shifts: [
      [MONDAY, '17:00', UNTIL_CLOSE],
      [TUESDAY, '17:00', UNTIL_CLOSE],
      [SATURDAY, '11:30', '19:30'],
    ],
  },
  {
    name: 'Kit Morgan',
    email: 'kit@example.com',
    phone: '07700 900111',
    usualRole: 'Glass Collector',
    otherRoles: ['Kitchen Porter'],
    shifts: [
      [WEDNESDAY, '17:00', '22:30', 'Kitchen Porter'],
      [FRIDAY, '19:00', '00:00'],
      [SATURDAY, '19:00', '00:00'],
    ],
  },
];

export interface WeekChanges {
  off: [name: string, day: number][];
  extra: [name: string, shift: PlannedShift][];
}

export const BUSY_WEEKENDS_QUIET_MONDAYS: WeekChanges = {
  off: [
    ['Aisha Khan', MONDAY],
    ['Aisha Khan', TUESDAY],
  ],
  extra: [
    ['Aisha Khan', [THURSDAY, '12:00', '18:00']],
    ['Grace Lee', [FRIDAY, '19:00', UNTIL_CLOSE]],
    ['Ellie Ward', [SATURDAY, '17:00', UNTIL_CLOSE]],
  ],
};

export function withChanges(name: string, shifts: PlannedShift[], { off, extra }: WeekChanges): PlannedShift[] {
  const daysOff = off.filter(([offName]) => offName === name).map(([, day]) => day);
  const extras = extra.filter(([extraName]) => extraName === name).map(([, shift]) => shift);
  return [...shifts.filter(([day]) => !daysOff.includes(day)), ...extras];
}

export function isChristmasDay(date: string) {
  return date.endsWith('-12-25');
}

export interface PlannedOpeningHours {
  days: number[];
  opensAt: string;
  closesAt: string;
}

export interface PlannedDepartment {
  name: string;
  roles: string[];
  closeDownMinutes: number;
  openingHours: PlannedOpeningHours[];
}

export const KITCHEN: PlannedDepartment = {
  name: 'Kitchen',
  roles: KITCHEN_ROLES,
  closeDownMinutes: 30,
  openingHours: [{ days: [TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY], opensAt: '12:00', closesAt: '22:00' }],
};

export const BAR: PlannedDepartment = {
  name: 'Bar',
  roles: BAR_ROLES,
  closeDownMinutes: 45,
  openingHours: [
    { days: [MONDAY, TUESDAY, WEDNESDAY, THURSDAY], opensAt: '12:00', closesAt: '23:00' },
    { days: [FRIDAY, SATURDAY], opensAt: '12:00', closesAt: '01:00' },
    { days: [SUNDAY], opensAt: '12:00', closesAt: '22:30' },
  ],
};
