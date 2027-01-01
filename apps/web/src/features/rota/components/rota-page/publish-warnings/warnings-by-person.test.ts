import { describe, expect, it } from 'vitest';
import { warningsByPerson } from './warnings-by-person';

const PRIYA = { staffMemberId: 'priya', staffMemberName: 'Priya Shah', staffMemberRow: 1 };
const DAN = { staffMemberId: 'dan', staffMemberName: 'Dan Price', staffMemberRow: 0 };

function line(key: string, person: typeof PRIYA) {
  return { key, targetId: key, title: key, text: key, textWithoutName: key, ...person };
}

describe('when warnings for two Staff Members are mixed', () => {
  const people = warningsByPerson([line('rest', PRIYA), line('hours', DAN), line('unavailable', PRIYA)]);

  it("lists the Staff Members in the Rota's row order", () => {
    expect(people.map(({ staffMemberName }) => staffMemberName)).toEqual(['Dan Price', 'Priya Shah']);
  });

  it("keeps each Staff Member's lines together, in the order given", () => {
    expect(people.map(({ lines }) => lines.map(({ key }) => key))).toEqual([['hours'], ['rest', 'unavailable']]);
  });
});
