interface TimedShift {
  shift: { startsAt: string };
}

interface PersonOfDay {
  shifts: TimedShift[];
}

function byStartsAt(a: TimedShift, b: TimedShift) {
  return a.shift.startsAt.localeCompare(b.shift.startsAt);
}

export function workingOnDay<Person extends PersonOfDay>(people: Person[]): Person[] {
  return people
    .flatMap((person) => {
      const [first, ...rest] = person.shifts.toSorted(byStartsAt);
      return first ? [{ person: { ...person, shifts: [first, ...rest] }, first }] : [];
    })
    .toSorted((a, b) => byStartsAt(a.first, b.first))
    .map(({ person }) => person);
}
