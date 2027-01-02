import { describe, expect, it } from 'vitest';
import { shownAfterOk } from './shown-after-ok';

const seen = {
  staffMemberId: 'sam',
  date: '2027-01-04',
  startTime: '12:00',
  endTime: '16:00',
  untilClose: false,
  roleId: 'floor',
  notes: '',
};

const roles: Record<string, string[]> = {
  sam: ['floor', 'bar', 'cellar', 'host'],
  jo: ['floor', 'host'],
  kit: ['bar', 'door'],
};

type Values = Partial<typeof seen>;

function shownAfter(mine: Values, theirs: Values) {
  return shownAfterOk({
    seen,
    mine: { ...seen, ...mine },
    theirs: { ...seen, ...theirs },
    rolesOfferedTo: (staffMemberId) => roles[staffMemberId] ?? [],
  });
}

describe('what Edit Shift shows after OK', () => {
  it.each([
    { field: 'startTime', who: 'nobody', mine: {}, theirs: {}, shown: '12:00' },
    { field: 'startTime', who: 'only me', mine: { startTime: '13:00' }, theirs: {}, shown: '13:00' },
    { field: 'startTime', who: 'only them', mine: {}, theirs: { startTime: '14:00' }, shown: '14:00' },
    { field: 'startTime', who: 'both', mine: { startTime: '13:00' }, theirs: { startTime: '14:00' }, shown: '13:00' },
    { field: 'date', who: 'nobody', mine: {}, theirs: {}, shown: '2027-01-04' },
    { field: 'date', who: 'only me', mine: { date: '2027-01-05' }, theirs: {}, shown: '2027-01-05' },
    { field: 'date', who: 'only them', mine: {}, theirs: { date: '2027-01-06' }, shown: '2027-01-06' },
    {
      field: 'date',
      who: 'both',
      mine: { date: '2027-01-05' },
      theirs: { date: '2027-01-06' },
      shown: '2027-01-05',
    },
    { field: 'notes', who: 'nobody', mine: {}, theirs: {}, shown: '' },
    { field: 'notes', who: 'only me', mine: { notes: 'Mine' }, theirs: {}, shown: 'Mine' },
    { field: 'notes', who: 'only them', mine: {}, theirs: { notes: 'Theirs' }, shown: 'Theirs' },
    { field: 'notes', who: 'both', mine: { notes: 'Mine' }, theirs: { notes: 'Theirs' }, shown: 'Mine' },
  ] as const)('shows $field as $shown when $who changed it', ({ field, mine, theirs, shown }) => {
    expect(shownAfter(mine, theirs)[field]).toBe(shown);
  });

  it.each([
    { change: 'nobody changed either', mine: {}, theirs: {}, endTime: '16:00', untilClose: false },
    { change: 'I typed an End', mine: { endTime: '18:00' }, theirs: {}, endTime: '18:00', untilClose: false },
    { change: 'I ticked Until close', mine: { untilClose: true }, theirs: {}, endTime: '16:00', untilClose: true },
    { change: 'they typed an End', mine: {}, theirs: { endTime: '19:00' }, endTime: '19:00', untilClose: false },
    { change: 'they ticked Until close', mine: {}, theirs: { untilClose: true }, endTime: '16:00', untilClose: true },
    {
      change: 'I typed an End and they ticked Until close',
      mine: { endTime: '18:00' },
      theirs: { untilClose: true },
      endTime: '18:00',
      untilClose: false,
    },
    {
      change: 'I ticked Until close and they typed an End',
      mine: { untilClose: true },
      theirs: { endTime: '19:00' },
      endTime: '16:00',
      untilClose: true,
    },
    {
      change: 'I emptied the End',
      mine: { endTime: '' },
      theirs: { endTime: '19:00' },
      endTime: '',
      untilClose: false,
    },
  ])('takes End and Until close from one side when $change', ({ mine, theirs, endTime, untilClose }) => {
    expect(shownAfter(mine, theirs)).toMatchObject({ endTime, untilClose });
  });

  const untouched = {};
  const myStaff = { staffMemberId: 'kit', roleId: 'bar' };
  const myRole = { roleId: 'bar' };
  const myBoth = { staffMemberId: 'kit', roleId: 'door' };
  const theirStaff = { staffMemberId: 'jo' };
  const theirRole = { roleId: 'cellar' };
  const theirBoth = { staffMemberId: 'jo', roleId: 'host' };

  it.each([
    { i: 'nothing', they: 'nothing', mine: untouched, theirs: untouched, who: 'sam', role: 'floor' },
    { i: 'nothing', they: 'the person', mine: untouched, theirs: theirStaff, who: 'jo', role: 'floor' },
    { i: 'nothing', they: 'the Role', mine: untouched, theirs: theirRole, who: 'sam', role: 'cellar' },
    { i: 'nothing', they: 'both', mine: untouched, theirs: theirBoth, who: 'jo', role: 'host' },
    { i: 'the person', they: 'nothing', mine: myStaff, theirs: untouched, who: 'kit', role: 'bar' },
    { i: 'the person', they: 'the person', mine: myStaff, theirs: theirStaff, who: 'kit', role: 'bar' },
    { i: 'the person', they: 'the Role', mine: myStaff, theirs: theirRole, who: 'kit', role: 'bar' },
    { i: 'the person', they: 'both', mine: myStaff, theirs: theirBoth, who: 'kit', role: 'bar' },
    { i: 'the Role', they: 'nothing', mine: myRole, theirs: untouched, who: 'sam', role: 'bar' },
    { i: 'the Role', they: 'the person', mine: myRole, theirs: theirStaff, who: 'jo', role: 'floor' },
    { i: 'the Role', they: 'the Role', mine: myRole, theirs: theirRole, who: 'sam', role: 'bar' },
    { i: 'the Role', they: 'both', mine: myRole, theirs: theirBoth, who: 'jo', role: 'host' },
    { i: 'both', they: 'nothing', mine: myBoth, theirs: untouched, who: 'kit', role: 'door' },
    { i: 'both', they: 'the person', mine: myBoth, theirs: theirStaff, who: 'kit', role: 'door' },
    { i: 'both', they: 'the Role', mine: myBoth, theirs: theirRole, who: 'kit', role: 'door' },
    { i: 'both', they: 'both', mine: myBoth, theirs: theirBoth, who: 'kit', role: 'door' },
  ])('shows $who as $role when I changed $i and they changed $they', ({ mine, theirs, who, role }) => {
    expect(shownAfter(mine, theirs)).toMatchObject({ staffMemberId: who, roleId: role });
  });

  it('shows the Role that goes with the person I picked when that is the one the Shift had', () => {
    expect(shownAfter({ staffMemberId: 'jo' }, { roleId: 'host' })).toMatchObject({
      staffMemberId: 'jo',
      roleId: 'floor',
    });
  });

  it('keeps my Role when the person they moved the Shift to works it', () => {
    expect(shownAfter({ roleId: 'host' }, theirStaff)).toMatchObject({ staffMemberId: 'jo', roleId: 'host' });
  });

  it('shows no Role when neither Role is one the person I picked can be shown with', () => {
    expect(shownAfter({ staffMemberId: 'kit', roleId: '' }, untouched)).toMatchObject({
      staffMemberId: 'kit',
      roleId: '',
    });
  });
});
