import { ItemGroup } from '@/components/item-group/item-group';
import type { NotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';
import type { PersonToNotify } from '../person-to-notify';
import { NotifyPerson } from './notify-person/notify-person';

interface NotifyGroupProps {
  heading: string;
  timeZone: string;
  week: NotifiedWeek;
  people: PersonToNotify[];
}

export function NotifyGroup({ heading, timeZone, week, people }: NotifyGroupProps) {
  if (people.length === 0) {
    return null;
  }

  return (
    <section className="mt-2 flex shrink-0 flex-col">
      <h3 className="text-base font-semibold">{heading}</h3>
      <ItemGroup aria-label={heading} layout="ruled">
        {people.map((person) => (
          <NotifyPerson key={person.staffMemberId} timeZone={timeZone} week={week} person={person} />
        ))}
      </ItemGroup>
    </section>
  );
}
